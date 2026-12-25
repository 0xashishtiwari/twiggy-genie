import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { addToCartSchema } from "../../cart/cart.schema";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import { cartResponseSchema } from "../mcp.schemas";

/**
 * Delegates to cartService.addItem, which rechecks dish availability,
 * restaurant openness, the existing cart's restaurant consistency,
 * the per-dish quantity cap, and the user's dietary/allergen profile
 * against server-side catalogue prices. The user ID comes from the
 * authenticated MCP context, never from tool arguments.
 */
export function registerAddToCartTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "add_to_cart",
    {
      title: "Add dish to cart",
      description:
        "Add a dish to the signed-in user's cart. The cart can only contain dishes " +
        "from one restaurant; adding from a second restaurant, exceeding 20 per dish, " +
        "or adding a dish that conflicts with the user's diet/allergen profile is " +
        "rejected by the backend. Prices always come from the server catalogue.",
      inputSchema: addToCartSchema,
      outputSchema: cartResponseSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const cart = await deps.cart.addItem(context.userId, input);
        const added = cart.items.find((item) => item.dishId === input.dishId);
        const name = added?.dishName ?? input.dishId;
        const text =
          `Added ${input.quantity} x ${name} to the cart. ` +
          `Cart subtotal is ₹${cart.subtotal} across ${cart.totalItemCount} item(s).`;
        return toolSuccess(text, cart);
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
