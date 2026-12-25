import { getEnv } from "../../config/env";

export interface AgentConfig {
  geminiApiKey: string | null;
  geminiModel: string;
  mcpUrl: string;
}

/**
 * Agent configuration from the central env schema. The Gemini key is
 * optional: without it the agent still runs with heuristic intent
 * extraction and template responses.
 */
export function getAgentConfig(): AgentConfig {
  const env = getEnv();
  return {
    geminiApiKey: env.GEMINI_API_KEY ?? null,
    geminiModel: env.GEMINI_MODEL,
    mcpUrl: env.MCP_SERVER_URL ?? `http://127.0.0.1:${env.PORT}/mcp`,
  };
}
