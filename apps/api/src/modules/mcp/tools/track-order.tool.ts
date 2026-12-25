import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { orderIdParamSchema } from "../../orders/order.schema";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import {
  mcpOrderResponseSchema,
  orderItemResponseSchema,
  restaurantResponseSchema,
  toMcpOrderResponse,
} from "../mcp.schemas";

export const trackOrderInputSchema = z.object({
  orderId: orderIdParamSchema.shape.orderId.describe(
    "Order ID returned by place_order.",
  ),
});

const statusHistoryEntrySchema = z.object({
  previousStatus: z.string().nullable(),
  newStatus: z.string(),
  createdAt: z.string(),
});

const trackOrderOutputSchema = z.object({
  orderId: z.string(),
  status: z.string(),
  estimatedDeliveryAt: z.string().nullable(),
  placedAt: z.string(),
  history: z.array(statusHistoryEntrySchema),
  restaurant: restaurantResponseSchema,
  items: z.array(orderItemResponseSchema),
  subtotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
  deliveryAddress: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  cancellable: z.boolean(),
});

/**
 * Ownership is enforced by the order service: loadOwnedOrder returns
 * the same 404 for a missing order and another user's order, so this
 * tool never reveals that an order ID belongs to someone else.
 * Combines orderService.trackOrder (status + history) with
 * orderService.getOrder (items, totals, restaurant, address);
 * delivery coordinates are excluded from the MCP output.
 */
export function registerTrackOrderTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "track_order",
    {
      title: "Track order",
      description:
        "Track one of the signed-in user's orders: current status, status history, " +
        "items, totals, restaurant and estimated delivery time. Orders belonging " +
        "to other users are reported as not found.",
      inputSchema: trackOrderInputSchema,
      outputSchema: trackOrderOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const tracking = await deps.orders.trackOrder(
          context.userId,
          input.orderId,
        );
        const order = toMcpOrderResponse(
          await deps.orders.getOrder(context.userId, input.orderId),
        );
        const cancellable =
          order.status === "PLACED" || order.status === "ACCEPTED";
        const structured = {
          orderId: tracking.orderId,
          status: tracking.status,
          estimatedDeliveryAt: tracking.estimatedDeliveryAt,
          placedAt: tracking.placedAt,
          history: tracking.history,
          restaurant: order.restaurant,
          items: order.items,
          subtotal: order.subtotal,
          deliveryFee: order.deliveryFee,
          total: order.total,
          deliveryAddress: order.deliveryAddress,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
          cancellable,
        };
        const historyText = tracking.history
          .map((entry) => `${entry.newStatus} at ${entry.createdAt}`)
          .join(" → ");
        const text =
          `Order ${tracking.orderId} from ${order.restaurant.name} is ` +
          `${tracking.status}. Total ₹${order.total}. ` +
          `Estimated delivery: ${tracking.estimatedDeliveryAt ?? "not available"}. ` +
          `History: ${historyText}.` +
          (cancellable
            ? " This order can still be cancelled with cancel_order."
            : " This order can no longer be cancelled.");
        return toolSuccess(text, structured);
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
