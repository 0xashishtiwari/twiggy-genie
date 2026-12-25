import { MemorySaver } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { normalizeDatabaseUrl } from "../../config/database";
import { getEnv } from "../../config/env";

export type AgentCheckpointer = PostgresSaver | MemorySaver;

let cached: Promise<AgentCheckpointer> | undefined;

/**
 * Production checkpointer: PostgreSQL via the official LangGraph
 * PostgresSaver (tables are created by setup()). The connection
 * string reuses the app's normalized DATABASE_URL so pooler/SSL
 * handling matches Prisma. Tests inject MemorySaver instead.
 * Conversation history therefore survives API restarts.
 */
export function getPostgresCheckpointer(): Promise<AgentCheckpointer> {
  if (!cached) {
    cached = (async () => {
      const url = normalizeDatabaseUrl(getEnv().DATABASE_URL);
      if (!url) {
        return new MemorySaver();
      }
      const saver = PostgresSaver.fromConnString(url);
      await saver.setup();
      return saver;
    })();
  }
  return cached;
}
