import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { confirmOrderSchema } from "../../checkout/checkout.schema";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import { placedOrderResponseSchema } from "../mcp.schemas";

/**
 * Delegates to checkoutService.confirmOrder — the same code path as
 * REST POST /api/checkout/confirm. It all runs inside one
 * transaction, bound to the authenticated user: confirmation
 * ownership, expiry (410), cart-snapshot and total equality, dietary
 * revalidation, and atomic one-time consumption, so a confirmation
 * can never place two orders or be replayed by its owner or anyone
 * else.
 *
 * Approval: for totals above ₹2,000 the backend rejects the call
 * unless highValueConfirmed is true (the existing REST approval
 * mechanism). Only set that flag after the user has explicitly
 * confirmed the preview total; never infer approval from the
 * conversation. For totals at or below ₹2,000 the confirmationId
 * from preview_order is the credential, and this tool must still
 * only be called after the user explicitly approves the preview.
 */
export function registerPlaceOrderTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "place_order",
    {
      title: "Place order",
      description:
        "Place the order for a preview_order confirmationId. Call ONLY after the " +
        "user has explicitly approved the preview totals. For orders above ₹2,000, " +
        "highValueConfirmed must be true and may only be set after the user " +
        "separately and explicitly confirms that high total; the backend rejects " +
        "the order otherwise. Confirmations expire after 10 minutes, are consumed " +
        "atomically on success (calling twice never creates two orders), and are " +
        "invalidated if the cart changed after preview.",
      inputSchema: confirmOrderSchema,
      outputSchema: placedOrderResponseSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const order = await deps.checkout.confirmOrder(context.userId, input);
        const text =
          `Order ${order.id} placed from ${order.restaurantId}: total ₹${order.total} ` +
          `(subtotal ₹${order.subtotal} + delivery ₹${order.deliveryFee}), ` +
          `status ${order.status}. Estimated delivery at ${order.estimatedDeliveryAt}.`;
        return toolSuccess(text, order);
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
