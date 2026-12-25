import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  cancelOrderSchema,
  orderIdParamSchema,
} from "../../orders/order.schema";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import { mcpOrderResponseSchema, toMcpOrderResponse } from "../mcp.schemas";

export const cancelOrderInputSchema = z.object({
  orderId: orderIdParamSchema.shape.orderId.describe(
    "Order ID returned by place_order.",
  ),
  reason: cancelOrderSchema.shape.reason.describe(
    "Optional cancellation reason recorded on the order.",
  ),
});

/**
 * Delegates to orderService.cancelOrder, which enforces ownership
 * (same 404 for another user's order) and the allowed transition:
 * only PLACED or ACCEPTED orders can cancel; later statuses are
 * rejected. Cancelling an already-cancelled order is idempotent in
 * the service and returns the order unchanged.
 */
export function registerCancelOrderTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "cancel_order",
    {
      title: "Cancel order",
      description:
        "Cancel one of the signed-in user's orders if it is still PLACED or " +
        "ACCEPTED. Orders that are already being prepared or later cannot be " +
        "cancelled and return an error. Only call after the user asks to cancel.",
      inputSchema: cancelOrderInputSchema,
      outputSchema: mcpOrderResponseSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const order = toMcpOrderResponse(
          await deps.orders.cancelOrder(context.userId, input.orderId, {
            reason: input.reason,
          }),
        );
        const text =
          `Order ${order.id} status is now ${order.status}.` +
          (order.cancellationReason
            ? ` Cancellation reason: ${order.cancellationReason}.`
            : "");
        return toolSuccess(text, order);
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
