import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from "@langchain/core/messages";
import type { DynamicStructuredTool } from "@langchain/core/tools";
import { getAgentConfig, type AgentConfig } from "./agent.config";
import {
  getPostgresCheckpointer,
  type AgentCheckpointer,
} from "./agent.checkpointer";
import { buildAgentGraph } from "./agent.graph";
import { buildExtractionPrompt, buildResponsePrompt } from "./agent.prompts";
import { createAgentService, type AgentService } from "./agent.service";
import {
  intentExtractionSchema,
  type AgentLlm,
  type IntentExtraction,
  type ToolCallRecord,
  type ToolLoopHooks,
  type ToolLoopInput,
  type ToolLoopResult,
} from "./agent.types";
import {
  LLM_EXCLUDED_TOOLS,
  createMcpAdapterToolFactory,
  invokeMcpTool,
  type McpToolFactory,
} from "./services/mcp-client.service";

/**
 * Per-million-token USD rates for cost estimation. Empty until
 * verified against current Gemini pricing — estimateGeminiCostUsd
 * returns null (unknown) rather than guessing. Token usage itself
 * is always recorded when the provider reports it.
 */
const GEMINI_PRICE_PER_MTOK: Record<string, { input: number; output: number }> =
  {};

export function estimateGeminiCostUsd(
  model: string,
  usage: { inputTokens: number; outputTokens: number },
): number | null {
  const rates = GEMINI_PRICE_PER_MTOK[model];
  if (!rates) return null;
  return (
    (usage.inputTokens / 1_000_000) * rates.input +
    (usage.outputTokens / 1_000_000) * rates.output
  );
}

function contentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((block) =>
        block !== null &&
        typeof block === "object" &&
        "text" in block &&
        typeof (block as { text: unknown }).text === "string"
          ? (block as { text: string }).text
          : "",
      )
      .join("");
  }
  return "";
}

/** Hard ceilings per Gemini call: a slow/hung call falls back to the
 * deterministic path instead of stalling the whole chat turn. The
 * phrasing pass is cosmetic (the template reply is already exact),
 * so it gets the tighter cap. Benchmarked Dec 2026 against this
 * key: gemini-3.5-flash-lite extraction ran ~1.2-2s consistently;
 * gemini-3.1-flash-lite was ~0.3s faster at the median but spiked
 * to 12-49s, and gemini-3.5-flash took 10-18s — hence the default
 * stays on 3.5-flash-lite (see GEMINI_MODEL in config/env.ts). */
const EXTRACTION_TIMEOUT_MS = 3000;
const RESPONSE_TIMEOUT_MS = 2000;
/** Per model-step ceiling inside the tool loop; a hung step returns
 * whatever facts were already collected instead of stalling.
 * 5s (not 3s): live steps occasionally spike past 3s, and losing
 * the first step would fail the whole turn. */
const TOOL_CALL_TIMEOUT_MS = 5000;

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Production LLM: Gemini via LangChain structured output for intent
 * extraction, plain generation for response phrasing. Any failure
 * (or timeout) returns null so nodes fall back to heuristic/template
 * behavior.
 */
export class GeminiAgentLlm implements AgentLlm {
  readonly modelName: string;
  // Separate instances so extraction (classification: deterministic,
  // short capped output) and response phrasing (short natural text)
  // each get their own temperature/output budget.
  private readonly extractionModel: ChatGoogleGenerativeAI;
  private readonly responseModel: ChatGoogleGenerativeAI;
  private readonly toolModel: ChatGoogleGenerativeAI;
  private lastUsage: { inputTokens: number; outputTokens: number } | null =
    null;

  constructor(apiKey: string, modelName: string) {
    this.modelName = modelName;
    this.extractionModel = new ChatGoogleGenerativeAI({
      model: modelName,
      apiKey,
      temperature: 0,
      maxOutputTokens: 512,
    });
    this.responseModel = new ChatGoogleGenerativeAI({
      model: modelName,
      apiKey,
      temperature: 0.2,
      maxOutputTokens: 400,
    });
    this.toolModel = new ChatGoogleGenerativeAI({
      model: modelName,
      apiKey,
      temperature: 0.2,
      maxOutputTokens: 1024,
    });
  }

  async extractIntent(input: {
    history: string[];
    message: string;
    stateFactsJson: string;
  }): Promise<IntentExtraction | null> {
    try {
      const structured = this.extractionModel.withStructuredOutput(
        intentExtractionSchema,
      );
      const output: unknown = await withTimeout(
        structured.invoke(buildExtractionPrompt(input)),
        EXTRACTION_TIMEOUT_MS,
      );
      if (output === null) return null;
      const parsed = intentExtractionSchema.safeParse(output);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  async generateResponse(input: { factsJson: string }): Promise<string | null> {
    try {
      const result = await withTimeout(
        this.responseModel.invoke(buildResponsePrompt(input.factsJson)),
        RESPONSE_TIMEOUT_MS,
      );
      if (result === null) return null;
      const usage = (
        result as {
          usage_metadata?: { input_tokens?: number; output_tokens?: number };
        }
      ).usage_metadata;
      if (usage) {
        this.lastUsage = {
          inputTokens: usage.input_tokens ?? 0,
          outputTokens: usage.output_tokens ?? 0,
        };
      }
      const text = contentText(result.content).trim();
      return text.length > 0 ? text : null;
    } catch {
      return null;
    }
  }

  /**
   * Generic MCP tool loop: the model sees the discovered MCP tool
   * definitions, chooses calls step by step, and each result is fed
   * back until it answers in plain text. Approval-gated tools
   * (place_order) are never bound, backend guard hooks run around
   * every call, identical repeat calls are refused, and a hook can
   * stop the loop (checkout preview hands off to approval).
   */
  async runToolLoop(
    input: ToolLoopInput,
    hooks: ToolLoopHooks = {},
  ): Promise<ToolLoopResult | null> {
    const toolList: DynamicStructuredTool[] = [];
    const seenToolNames = new Set<string>();
    for (const tool of input.tools.values()) {
      if (seenToolNames.has(tool.name)) continue;
      seenToolNames.add(tool.name);
      const canonical = tool.name.replace(/^twiggy_/, "");
      if ((LLM_EXCLUDED_TOOLS as readonly string[]).includes(canonical)) {
        continue;
      }
      toolList.push(tool);
    }
    if (toolList.length === 0) return null;

    const modelWithTools = this.toolModel.bindTools(toolList);
    const messages: (SystemMessage | HumanMessage | AIMessage | ToolMessage)[] =
      [
        new SystemMessage(input.systemPrompt),
        ...input.messages.map((m) =>
          m.role === "assistant"
            ? new AIMessage(m.text)
            : new HumanMessage(m.text),
        ),
      ];
    const calls: ToolCallRecord[] = [];
    const seenCalls = new Set<string>();

    for (let step = 0; step < input.maxSteps; step += 1) {
      if (input.signal?.aborted) break;
      let response: AIMessage;
      try {
        const invoked = await withTimeout(
          modelWithTools.invoke(
            messages,
            input.signal ? { signal: input.signal } : undefined,
          ) as Promise<AIMessage>,
          TOOL_CALL_TIMEOUT_MS,
        );
        if (invoked === null) {
          return calls.length > 0
            ? { text: null, calls, stoppedEarly: false }
            : null;
        }
        response = invoked;
      } catch {
        return calls.length > 0
          ? { text: null, calls, stoppedEarly: false }
          : null;
      }
      const usage = (
        response as {
          usage_metadata?: { input_tokens?: number; output_tokens?: number };
        }
      ).usage_metadata;
      if (usage) {
        this.lastUsage = {
          inputTokens: usage.input_tokens ?? 0,
          outputTokens: usage.output_tokens ?? 0,
        };
      }
      messages.push(response);

      const toolCalls = response.tool_calls ?? [];
      if (toolCalls.length === 0) {
        const text = contentText(response.content).trim();
        return { text: text.length > 0 ? text : null, calls, stoppedEarly: false };
      }

      // ask_clarification is exclusive: if a step batches it with
      // other tools, only the clarification runs — the turn ends
      // asking the user, never acting on guessed arguments.
      const clarificationCall = toolCalls.find(
        (call) => call.name.replace(/^twiggy_/, "") === "ask_clarification",
      );
      const effectiveToolCalls = clarificationCall
        ? [clarificationCall]
        : toolCalls;
      const executed = await Promise.all(
        effectiveToolCalls.map(async (call) => {
          const canonical = call.name.replace(/^twiggy_/, "");
          const args = (call.args ?? {}) as Record<string, unknown>;
          const startedAt = Date.now();
          const toolCallId = call.id ?? call.name;
          const finish = (
            record: ToolCallRecord,
            content: string,
          ): { record: ToolCallRecord; message: ToolMessage } => ({
            record,
            message: new ToolMessage({
              content,
              tool_call_id: toolCallId,
              name: call.name,
            }),
          });

          if (
            (LLM_EXCLUDED_TOOLS as readonly string[]).includes(canonical)
          ) {
            const error =
              "This tool is not available to you; it only runs through the backend approval flow after the user confirms.";
            return finish(
              { name: canonical, args, ok: false, durationMs: 0, error },
              JSON.stringify({ error }),
            );
          }
          const blocked = hooks.validateCall?.(canonical, args) ?? null;
          if (blocked !== null) {
            return finish(
              {
                name: canonical,
                args,
                ok: false,
                durationMs: Date.now() - startedAt,
                error: blocked,
              },
              JSON.stringify({ error: blocked }),
            );
          }
          const repeatKey = `${canonical}:${JSON.stringify(args)}`;
          if (seenCalls.has(repeatKey)) {
            const error =
              "You already called this tool with exactly these arguments this turn. Use the previous result, or change the arguments.";
            return finish(
              {
                name: canonical,
                args,
                ok: false,
                durationMs: Date.now() - startedAt,
                error,
              },
              JSON.stringify({ error }),
            );
          }
          seenCalls.add(repeatKey);

          hooks.onToolStart?.(canonical, args);
          try {
            const { structured, text } = await invokeMcpTool<unknown>(
              input.tools,
              canonical,
              args,
            );
            const transformed = hooks.transformResult
              ? hooks.transformResult(canonical, args, structured)
              : {
                  content:
                    text.length > 0
                      ? text
                      : JSON.stringify(structured ?? null),
                  result: structured,
                };
            return finish(
              {
                name: canonical,
                args,
                ok: true,
                durationMs: Date.now() - startedAt,
                result: transformed.result,
              },
              transformed.content,
            );
          } catch (err) {
            const error = String(
              (err as { message?: unknown })?.message ?? err,
            ).slice(0, 300);
            return finish(
              {
                name: canonical,
                args,
                ok: false,
                durationMs: Date.now() - startedAt,
                error,
              },
              JSON.stringify({ error }),
            );
          }
        }),
      );

      for (const { record, message } of executed) {
        calls.push(record);
        messages.push(message);
      }
      for (const { record } of executed) {
        if (hooks.onToolResult?.(record) === true) {
          return { text: null, calls, stoppedEarly: true };
        }
      }
    }
    return { text: null, calls, stoppedEarly: false };
  }

  getLastUsage(): { inputTokens: number; outputTokens: number } | null {
    return this.lastUsage;
  }
}

export function createGeminiLlm(config: AgentConfig): AgentLlm | null {
  if (config.geminiApiKey === null) return null;
  return new GeminiAgentLlm(config.geminiApiKey, config.geminiModel);
}

export interface AgentModuleDeps {
  llm?: AgentLlm | null;
  checkpointer?: AgentCheckpointer;
  mcpToolsFactory?: McpToolFactory;
}

export async function createAgentModule(
  deps: AgentModuleDeps = {},
): Promise<AgentService> {
  const config = getAgentConfig();
  const llm = deps.llm !== undefined ? deps.llm : createGeminiLlm(config);
  const checkpointer = deps.checkpointer ?? (await getPostgresCheckpointer());
  const graph = buildAgentGraph(checkpointer);
  const mcpToolsFactory =
    deps.mcpToolsFactory ?? createMcpAdapterToolFactory(config.mcpUrl);
  return createAgentService({ graph, mcpToolsFactory, llm });
}

let singleton: Promise<AgentService> | undefined;

/** Lazily-initialized production service used by the HTTP routes. */
export function getAgentService(): Promise<AgentService> {
  singleton ??= createAgentModule();
  return singleton;
}
