import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { CartResponse } from "../../cart/cart.types";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import { cartResponseSchema } from "../mcp.schemas";

function toText(cart: CartResponse): string {
  if (cart.items.length === 0) {
    return "The cart is empty.";
  }
  const restaurant = cart.restaurant ? ` from ${cart.restaurant.name}` : "";
  const lines = cart.items.map(
    (item) =>
      `- ${item.dishName} (${item.dishId}) x${item.quantity} at ₹${item.unitPrice} = ₹${item.itemTotal}`,
  );
  return (
    `Cart${restaurant} (${cart.totalItemCount} item(s)), subtotal ₹${cart.subtotal}:\n` +
    lines.join("\n")
  );
}

/**
 * Returns the authenticated user's own cart via cartService.getCart.
 * Takes no arguments; in particular there is no userId argument, so
 * one user can never address another user's cart through this tool.
 */
export function registerViewCartTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "view_cart",
    {
      title: "View cart",
      description:
        "Show the signed-in user's current cart: restaurant, items, quantities, " +
        "unit prices and subtotal. Takes no arguments and always returns the " +
        "authenticated user's own cart.",
      inputSchema: z.object({}),
      outputSchema: cartResponseSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      try {
        const cart = await deps.cart.getCart(context.userId);
        return toolSuccess(toText(cart), cart);
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
