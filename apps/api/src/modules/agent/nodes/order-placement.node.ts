import type { RunnableConfig } from "@langchain/core/runnables";
import { toolErrorMessage } from "../agent.errors";
import type { AgentStateType } from "../agent.state";
import { runtimeFromConfig } from "../agent.types";
import { invokeMcpTool } from "../services/mcp-client.service";
import { safeWriter, toolResultDetail } from "./tool-execution.node";

interface PlacedOrderResult {
  id: string;
  status: string;
  total: number;
}

/**
 * The ONLY place place_order is invoked. It reads the confirmation
 * ID from checkpointed state (written by preview_order) and the
 * high-value flag from the approval decision — never from LLM
 * output. The checkout service re-validates ownership, expiry, cart
 * snapshot and total, and consumes the confirmation atomically, so
 * duplicate placement or a changed cart cannot create an order.
 */
export async function orderPlacementNode(
  state: AgentStateType,
  config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const base: Partial<AgentStateType> = {
    pendingConfirmationId: null,
    pendingPreview: null,
  };
  if (state.approvalStatus !== "approved" || !state.pendingConfirmationId) {
    return {
      ...base,
      approvalStatus: "none",
      turnOutcome: "approval_rejected",
    };
  }

  const { mcpTools } = runtimeFromConfig(config);
  if (!mcpTools) {
    return {
      ...base,
      errorMessage:
        "I couldn't connect to the ordering service to place your order. Please try again.",
      turnOutcome: "placement_failed",
    };
  }
  const placeTool = mcpTools.get("place_order");
  if (!placeTool) {
    return {
      ...base,
      errorMessage: "Order placement is unavailable right now.",
      turnOutcome: "placement_failed",
    };
  }

  const writer = safeWriter();
  writer?.({ type: "tool_start", tool: "place_order" });
  const startedAt = Date.now();
  try {
    const { structured } = await invokeMcpTool<PlacedOrderResult>(
      mcpTools,
      "place_order",
      {
        confirmationId: state.pendingConfirmationId,
        highValueConfirmed:
          state.pendingPreview?.requiresAdditionalConfirmation === true
            ? state.approvalHighValueConfirmed === true
            : false,
      },
    );
    const durationMs = Date.now() - startedAt;
    writer?.({
      type: "tool_result",
      tool: "place_order",
      ok: true,
      durationMs,
      detail: toolResultDetail(structured),
    });
    return {
      ...base,
      approvalStatus: "placed",
      placedOrderId: structured.id,
      placedOrderStatus: structured.status,
      lastOrderId: structured.id,
      turnOutcome: "order_placed",
      turnFacts: {
        orderId: structured.id,
        status: structured.status,
        total: structured.total,
      },
      toolTrace: [
        ...state.toolTrace,
        { tool: "place_order", ok: true, durationMs },
      ],
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    writer?.({
      type: "tool_result",
      tool: "place_order",
      ok: false,
      durationMs,
    });
    return {
      ...base,
      approvalStatus: "none",
      errorMessage: toolErrorMessage(err),
      turnOutcome: "placement_failed",
      toolTrace: [
        ...state.toolTrace,
        { tool: "place_order", ok: false, durationMs },
      ],
    };
  }
}
