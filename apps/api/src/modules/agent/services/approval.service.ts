import { ApiError } from "../../../utils/api-error";
import type { PendingPreviewFacts } from "../agent.types";

/**
 * Pre-resume approval checks for POST /api/agent/approve. These run
 * before the graph is resumed; the placement node and the checkout
 * service re-validate everything again (ownership, expiry, cart
 * snapshot, one-time consumption) when place_order finally executes.
 */
export function assertPendingApproval(
  approvalStatus: string,
  pendingPreview: PendingPreviewFacts | null,
  pendingConfirmationId: string | null,
): PendingPreviewFacts {
  if (
    approvalStatus !== "awaiting" ||
    pendingPreview === null ||
    pendingConfirmationId === null
  ) {
    throw ApiError.conflict(
      "No pending checkout approval for this conversation",
    );
  }
  return pendingPreview;
}

export function isPendingPreviewExpired(pending: PendingPreviewFacts): boolean {
  return new Date(pending.expiresAt).getTime() <= Date.now();
}

export function assertExpectedTotal(
  pending: PendingPreviewFacts,
  expectedTotal: number | undefined,
): void {
  if (expectedTotal !== undefined && expectedTotal !== pending.total) {
    throw ApiError.conflict(
      "The preview total has changed. Ask Genie for a fresh preview.",
    );
  }
}
