import type { RunnableConfig } from "@langchain/core/runnables";
import type { AgentStateType } from "../agent.state";
import type { PendingClarificationFacts } from "../agent.types";
import { safeWriter } from "./tool-execution.node";

/**
 * Marks the turn as a clarification. The question itself was set by
 * validate-context (or tool-execution when no compliant dish
 * exists); the response node phrases it for the user. State is
 * preserved so the next message can resolve the ambiguity.
 *
 * Emits `clarification_required` so the client can render the
 * question (and, when the structured detail carries options,
 * clickable quick-reply chips) instead of only streaming text.
 */
export async function clarificationNode(
  state: AgentStateType,
  _config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const existing = state.pendingClarificationDetail ?? null;
  const question = state.pendingClarification;
  const factsOptions = Array.isArray(state.turnFacts["options"])
    ? state.turnFacts["options"].filter(
        (o): o is string => typeof o === "string" && o.trim().length > 0,
      )
    : undefined;
  const factsMissingField =
    typeof state.turnFacts["missingField"] === "string"
      ? state.turnFacts["missingField"]
      : undefined;
  // Prefer the fresh question string; reuse the structured detail
  // only when it describes that same question (never a stale one
  // left over from an earlier turn).
  const sameQuestion = existing?.question === question ? existing : null;
  const missingField = sameQuestion?.missingField ?? factsMissingField;
  const options = sameQuestion?.options ?? factsOptions;
  const detail: PendingClarificationFacts | null =
    question !== null
      ? {
          question,
          ...(missingField !== undefined ? { missingField } : {}),
          ...(options !== undefined && options.length > 0 ? { options } : {}),
        }
      : existing;

  if (detail !== null) {
    safeWriter()?.({
      type: "clarification_required",
      question: detail.question,
      ...(detail.options !== undefined && detail.options.length > 0
        ? { options: detail.options }
        : {}),
    });
  }

  return {
    turnOutcome: "clarification",
    ...(detail !== null ? { pendingClarificationDetail: detail } : {}),
  };
}
