import type { RunnableConfig } from "@langchain/core/runnables";
import { toolErrorMessage } from "../agent.errors";
import type { AgentStateType } from "../agent.state";
import { runtimeFromConfig, type PendingPreviewFacts } from "../agent.types";
import { safeWriter, tracedInvoke } from "./tool-execution.node";

interface PreviewToolResult {
  confirmationId: string;
  expiresAt: string;
  restaurant: { id: string; name: string };
  items: PendingPreviewFacts["items"][number][];
  subtotal: number;
  deliveryFee: number;
  total: number;
  requiresAdditionalConfirmation: boolean;
  deliveryAddress: string;
  estimatedDeliveryMinutes: number;
}

/**
 * Deterministic checkout preview: calls preview_order directly
 * (never through the LLM) and stores the confirmation ID and itemised
 * totals in checkpointed state for the approval interrupt. The
 * confirmation is user-bound, expires in 10 minutes, and is tied to
 * a cart snapshot by the checkout service.
 */
export async function checkoutPreviewNode(
  state: AgentStateType,
  config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const { mcpTools } = runtimeFromConfig(config);
  const trace = [...state.toolTrace];
  if (!mcpTools) {
    return {
      errorMessage:
        "I couldn't connect to the ordering service. Please try again in a moment.",
      turnOutcome: "error",
      toolTrace: trace,
    };
  }
  const writer = safeWriter();
  try {
    const preview = await tracedInvoke<PreviewToolResult>(
      mcpTools,
      "preview_order",
      {},
      trace,
      writer,
    );
    const pending: PendingPreviewFacts = {
      confirmationId: preview.confirmationId,
      expiresAt: preview.expiresAt,
      restaurantId: preview.restaurant.id,
      restaurantName: preview.restaurant.name,
      items: preview.items,
      subtotal: preview.subtotal,
      deliveryFee: preview.deliveryFee,
      total: preview.total,
      requiresAdditionalConfirmation: preview.requiresAdditionalConfirmation,
      deliveryAddress: preview.deliveryAddress,
      estimatedDeliveryMinutes: preview.estimatedDeliveryMinutes,
    };
    writer?.({
      type: "checkout_preview",
      total: pending.total,
      subtotal: pending.subtotal,
      deliveryFee: pending.deliveryFee,
      requiresAdditionalConfirmation: pending.requiresAdditionalConfirmation,
      expiresAt: pending.expiresAt,
    });
    return {
      pendingConfirmationId: pending.confirmationId,
      pendingPreview: pending,
      approvalStatus: "awaiting",
      turnOutcome: "preview_ready",
      turnFacts: {},
      toolTrace: trace,
    };
  } catch (err) {
    return {
      errorMessage: toolErrorMessage(err),
      turnOutcome: "error",
      toolTrace: trace,
    };
  }
}
