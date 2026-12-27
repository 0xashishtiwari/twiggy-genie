import type * as cartService from "../cart/cart.service";
import type * as checkoutService from "../checkout/checkout.service";
import type * as menuService from "../menu/menu.service";
import type * as orderService from "../orders/order.service";
import type * as restaurantService from "../restaurants/restaurant.service";
import type * as userService from "../users/user.service";

/**
 * Request-scoped authenticated context for MCP tool execution.
 * The user ID comes only from a verified bearer token (see
 * mcp.auth.ts); tools never accept a userId argument from the client.
 */
export interface McpAuthContext {
  userId: string;
  email: string;
  name: string;
  sessionId: string;
  /** Web access JWT ("jwt") or opaque evaluation token ("eval"). */
  authMethod: "jwt" | "eval";
}

/**
 * Business services the MCP tools delegate to. Injected as one bag so
 * tool handlers stay thin and unit-testable with mocks; production
 * wiring uses the real module services (see mcp.server.ts).
 */
export interface McpServices {
  restaurants: typeof restaurantService;
  menu: typeof menuService;
  cart: typeof cartService;
  checkout: typeof checkoutService;
  orders: typeof orderService;
  users: typeof userService;
}

declare global {
  namespace Express {
    interface Request {
      mcpContext?: McpAuthContext;
    }
  }
}
