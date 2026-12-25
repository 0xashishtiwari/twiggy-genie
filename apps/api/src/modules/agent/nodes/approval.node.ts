import { interrupt } from "@langchain/langgraph";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { AgentStateType } from "../agent.state";
import { approvalDecisionSchema, type ApprovalDecision } from "../agent.types";

function parseDecision(value: unknown): ApprovalDecision {
  const parsed = approvalDecisionSchema.safeParse(value);
  return parsed.success ? parsed.data : { approved: false };
}

/**
 * Approval gate. Pauses the graph with interrupt() until the
 * authenticated user acts through POST /api/agent/approve — chat
 * text alone can never resume it. For totals above ₹2,000 the loop
 * interrupts again until the resume payload carries the separate
 * high-value confirmation; the amount shown is the exact preview
 * total from checkpointed state, never an LLM-generated value.
 */
export async function approvalNode(
  state: AgentStateType,
  _config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const pending = state.pendingPreview;
  if (pending === null) {
    return { approvalStatus: "none", turnOutcome: "error" };
  }

  let decision = parseDecision(
    interrupt({
      type: "approval_required",
      total: pending.total,
      requiresAdditionalConfirmation: pending.requiresAdditionalConfirmation,
      expiresAt: pending.expiresAt,
    }),
  );

  while (
    decision.approved &&
    pending.requiresAdditionalConfirmation &&
    decision.highValueConfirmed !== true
  ) {
    decision = parseDecision(
      interrupt({
        type: "approval_required_high_value",
        total: pending.total,
        requiresAdditionalConfirmation: true,
        expiresAt: pending.expiresAt,
      }),
    );
  }

  if (!decision.approved) {
    return {
      approvalStatus: "rejected",
      pendingConfirmationId: null,
      pendingPreview: null,
      approvalHighValueConfirmed: false,
      turnOutcome: "approval_rejected",
    };
  }

  return {
    approvalStatus: "approved",
    approvalHighValueConfirmed: decision.highValueConfirmed === true,
    turnOutcome: "approval_granted",
  };
}
