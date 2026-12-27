import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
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
} from "./agent.types";
import {
  createMcpAdapterToolFactory,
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
