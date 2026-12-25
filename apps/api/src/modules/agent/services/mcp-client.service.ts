import { randomUUID } from "node:crypto";
import type { DynamicStructuredTool } from "@langchain/core/tools";
import { MCPAdapter } from "@langchain/mcp-adapters";
import { genericToolFailure } from "../agent.errors";

/**
 * Request-scoped MCP sessions. One adapter is created per chat /
 * approve request with that request's bearer token, tools are
 * discovered with listTools(), and the adapter is closed when the
 * request finishes — credentials and connections never leak across
 * users or persist beyond the request.
 *
 * `place_order` is present in the discovered map only so the
 * deterministic approval-controlled placement node can call it. It
 * is excluded from LLM-selectable tools by construction: the agent's
 * LLM surface (see AgentLlm) receives no tools at all, and intent
 * extraction can never invoke it.
 */
export const LLM_EXCLUDED_TOOLS = ["place_order"] as const;

export interface McpToolSession {
  toolsByName: Map<string, DynamicStructuredTool>;
  close(): Promise<void>;
}

export type McpToolFactory = (token: string) => Promise<McpToolSession>;

function canonicalToolName(rawName: string): string {
  return rawName.startsWith("twiggy_")
    ? rawName.slice("twiggy_".length)
    : rawName;
}

export function createMcpAdapterToolFactory(mcpUrl: string): McpToolFactory {
  return async (token: string): Promise<McpToolSession> => {
    const adapter = new MCPAdapter({
      servers: {
        twiggy: {
          url: mcpUrl,
          transport: "http",
          headers: { Authorization: `Bearer ${token}` },
        },
      },
    });
    try {
      const tools = await adapter.listTools();
      const toolsByName = new Map<string, DynamicStructuredTool>();
      for (const tool of tools) {
        toolsByName.set(tool.name, tool);
        toolsByName.set(canonicalToolName(tool.name), tool);
      }
      return {
        toolsByName,
        close: async () => {
          await adapter.close();
        },
      };
    } catch (err) {
      await adapter.close().catch(() => undefined);
      throw err;
    }
  };
}

export interface ToolInvocationResult<T> {
  structured: T;
  text: string;
}

/**
 * Invokes one MCP-derived LangChain tool and unwraps the adapter's
 * [content, artifacts] result: text content for display, and the
 * `mcp_structured_content` artifact for backend facts. MCP tool
 * errors throw (ToolException) on direct invocation — callers catch
 * and convert with toolErrorMessage.
 */
export async function invokeMcpTool<T>(
  toolsByName: Map<string, DynamicStructuredTool>,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolInvocationResult<T>> {
  const tool = toolsByName.get(name);
  if (!tool) {
    throw new Error(genericToolFailure());
  }
  // A toolCall id is required for the adapter to return a ToolMessage
  // carrying the structuredContent artifact; without it invoke()
  // returns only the text content.
  const raw: unknown = await tool.invoke(args, {
    toolCall: { id: randomUUID(), name, args },
  });

  if (Array.isArray(raw)) {
    const [content, artifacts] = raw as [unknown, unknown];
    const text = contentToText(content);
    const structured = findStructured(artifacts) as T;
    return { structured, text };
  }
  if (raw !== null && typeof raw === "object" && "content" in raw) {
    const record = raw as {
      content: unknown;
      artifact?: unknown;
      status?: unknown;
    };
    if (record.status === "error") {
      throw new Error(contentToText(record.content));
    }
    const structured = findStructured(record.artifact) as T;
    return { structured, text: contentToText(record.content) };
  }
  if (typeof raw === "string") {
    return { structured: undefined as T, text: raw };
  }
  return { structured: raw as T, text: "" };
}

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((block) => {
        if (
          block !== null &&
          typeof block === "object" &&
          "text" in block &&
          typeof (block as { text: unknown }).text === "string"
        ) {
          return (block as { text: string }).text;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function findStructured(artifacts: unknown): unknown {
  if (!Array.isArray(artifacts)) return undefined;
  for (const artifact of artifacts) {
    if (
      artifact !== null &&
      typeof artifact === "object" &&
      (artifact as { type?: unknown }).type === "mcp_structured_content"
    ) {
      return (artifact as { data: unknown }).data;
    }
  }
  return undefined;
}
