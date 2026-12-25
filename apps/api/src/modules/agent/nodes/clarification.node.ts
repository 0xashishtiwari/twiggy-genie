import type { RunnableConfig } from "@langchain/core/runnables";
import type { AgentStateType } from "../agent.state";

/**
 * Marks the turn as a clarification. The question itself was set by
 * validate-context (or tool-execution when no compliant dish
 * exists); the response node phrases it for the user. State is
 * preserved so the next message can resolve the ambiguity.
 */
export async function clarificationNode(
  _state: AgentStateType,
  _config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  return { turnOutcome: "clarification" };
}
