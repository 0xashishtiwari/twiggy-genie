import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import {
  mcpOrderResponseSchema,
  toMcpOrderResponse,
} from "../mcp.schemas";

export const listOrdersInputSchema = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(20)
    .describe("Maximum orders to return, newest first."),
});

const listOrdersOutputSchema = z.object({
  items: z.array(mcpOrderResponseSchema),
  nextCursor: z.string().nullable(),
  hasMore: z.boolean(),
});

/**
 * Lists the signed-in user's own past orders (newest first) with
 * items and dish IDs, so tool clients can resolve "track my order",
 * "cancel it", or "my usual" from real order IDs instead of
 * guessing. Coordinates are stripped like every other MCP order
 * shape (toMcpOrderResponse).
 */
export function registerListOrdersTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "list_orders",
    {
      title: "List past orders",
      description:
        "List the signed-in user's past orders, newest first, with order IDs, " +
        "status, restaurant and item dish IDs. Use this to find the order ID for " +
        "track_order/cancel_order, or to work out the user's usual order (latest " +
        "order at their most frequently ordered restaurant) before re-adding its " +
        "items with add_to_cart.",
      inputSchema: listOrdersInputSchema,
      outputSchema: listOrdersOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const list = await deps.orders.listOrders(context.userId, {
          limit: input.limit,
        });
        const items = list.items.map(toMcpOrderResponse);
        const lines = items.map((order) => {
          const summary = order.items
            .map((item) => `${item.quantity} x ${item.dishName}`)
            .join(", ");
          return `- ${order.id} · ${order.restaurant.name} · ${order.status} · ${order.createdAt} · ${summary} · ₹${order.total}`;
        });
        const text =
          items.length === 0
            ? "The user has no past orders yet."
            : `Past orders (newest first):\n${lines.join("\n")}`;
        return toolSuccess(text, {
          items,
          nextCursor: list.nextCursor,
          hasMore: list.hasMore,
        });
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
