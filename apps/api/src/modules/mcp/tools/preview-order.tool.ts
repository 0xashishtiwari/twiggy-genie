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
 * Delivery details are optional arguments: when the user gave an
 * address in the conversation, pass it here and it is saved to
 * their profile. Omitted values fall back to the saved profile,
 * then to a derived city delivery point, so preview also works for
 * fresh accounts and evaluation users with no saved address.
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
        "after preview invalidates the confirmation. deliveryAddress/latitude/" +
        "longitude are optional: pass them only when the user provided a " +
        "delivery address; they are saved to the user's profile. When omitted, " +
        "the saved profile address is used, or a derived city delivery point " +
        "for accounts that have none yet.",
      inputSchema: z.object({
        deliveryAddress: z
          .string()
          .trim()
          .min(1)
          .max(500)
          .optional()
          .describe(
            "Delivery address the user provided. Saved to their profile when given.",
          ),
        latitude: z
          .number()
          .min(-90)
          .max(90)
          .optional()
          .describe("Delivery latitude, when the user provided coordinates."),
        longitude: z
          .number()
          .min(-180)
          .max(180)
          .optional()
          .describe("Delivery longitude, when the user provided coordinates."),
      }),
      outputSchema: orderPreviewResponseSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const preview = await deps.checkout.createPreview(
          context.userId,
          input,
        );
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
