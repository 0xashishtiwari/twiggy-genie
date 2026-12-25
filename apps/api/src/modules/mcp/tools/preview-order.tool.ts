import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import { orderPreviewResponseSchema } from "../mcp.schemas";

/**
 * Delegates to checkoutService.createPreview, which revalidates the
 * cart, dietary profile, restaurant openness and current catalogue
 * prices, calculates the delivery fee and total, and stores a
 * hashed, expiring (10 minutes), cart-snapshot-bound confirmation
 * for the authenticated user.
 *
 * The existing checkout contract takes no address argument: the
 * delivery address and coordinates come from the user's saved
 * profile, so this tool takes no arguments either.
 */
export function registerPreviewOrderTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "preview_order",
    {
      title: "Preview order",
      description:
        "Generate a checkout preview for the signed-in user's cart: revalidated " +
        "prices, delivery fee, total, estimated delivery time and a confirmationId " +
        "that expires in 10 minutes. Show the total to the user and get their " +
        "explicit approval before calling place_order. If " +
        "requiresAdditionalConfirmation is true (total above ₹2,000), the user " +
        "must explicitly confirm that total as a separate step. Any cart change " +
        "after preview invalidates the confirmation.",
      inputSchema: z.object({}),
      outputSchema: orderPreviewResponseSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async () => {
      try {
        const preview = await deps.checkout.createPreview(context.userId);
        const lines = preview.items.map(
          (item) =>
            `- ${item.dishName} x${item.quantity} at ₹${item.unitPrice} = ` +
            `₹${item.itemTotal}${item.priceChanged ? " (price changed since added to cart)" : ""}`,
        );
        let text =
          `Order preview for ${preview.restaurant.name}:\n${lines.join("\n")}\n` +
          `Subtotal ₹${preview.subtotal}, delivery fee ₹${preview.deliveryFee}, ` +
          `total ₹${preview.total}. Estimated delivery in ` +
          `${preview.estimatedDeliveryMinutes} minutes to ${preview.deliveryAddress}. ` +
          `Confirmation ID ${preview.confirmationId} expires at ${preview.expiresAt}.`;
        if (preview.requiresAdditionalConfirmation) {
          text +=
            " This total is above ₹2,000: ask the user to explicitly confirm the " +
            "total, then call place_order with highValueConfirmed=true. Never set " +
            "that flag without their explicit confirmation.";
        } else {
          text +=
            " Ask the user to explicitly approve this order, then call place_order " +
            "with this confirmationId.";
        }
        return toolSuccess(text, preview);
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
