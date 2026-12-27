import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as cartService from "../cart/cart.service";
import * as checkoutService from "../checkout/checkout.service";
import * as menuService from "../menu/menu.service";
import * as orderService from "../orders/order.service";
import * as restaurantService from "../restaurants/restaurant.service";
import * as userService from "../users/user.service";
import type { McpAuthContext, McpServices } from "./mcp.context";
import { registerAddToCartTool } from "./tools/add-to-cart.tool";
import { registerCancelOrderTool } from "./tools/cancel-order.tool";
import { registerGetMenuTool } from "./tools/get-menu.tool";
import { registerListOrdersTool } from "./tools/list-orders.tool";
import { registerPlaceOrderTool } from "./tools/place-order.tool";
import { registerPreviewOrderTool } from "./tools/preview-order.tool";
import { registerSearchRestaurantsTool } from "./tools/search-restaurants.tool";
import { registerTrackOrderTool } from "./tools/track-order.tool";
import { registerUpdatePreferencesTool } from "./tools/update-preferences.tool";
import { registerViewCartTool } from "./tools/view-cart.tool";

/** Production wiring: the existing module services, unchanged. */
export const defaultServices: McpServices = {
  restaurants: restaurantService,
  menu: menuService,
  cart: cartService,
  checkout: checkoutService,
  orders: orderService,
  users: userService,
};

/**
 * Builds one MCP server instance for one authenticated session.
 * Tool registration is kept separate from transport handling: the
 * transport layer calls this factory with the request-scoped auth
 * context, and every tool closes over that context's user ID.
 */
export function createMcpServer(
  context: McpAuthContext,
  deps: McpServices = defaultServices,
): McpServer {
  const server = new McpServer({
    name: "twiggy-genie-mcp",
    version: "0.1.0",
  });

  registerSearchRestaurantsTool(server, context, deps);
  registerGetMenuTool(server, context, deps);
  registerAddToCartTool(server, context, deps);
  registerViewCartTool(server, context, deps);
  registerPreviewOrderTool(server, context, deps);
  registerPlaceOrderTool(server, context, deps);
  registerTrackOrderTool(server, context, deps);
  registerCancelOrderTool(server, context, deps);
  registerListOrdersTool(server, context, deps);
  registerUpdatePreferencesTool(server, context, deps);

  return server;
}
