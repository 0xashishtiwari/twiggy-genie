import type { DynamicStructuredTool } from "@langchain/core/tools";
import type { RunnableConfig } from "@langchain/core/runnables";
import { getWriter } from "@langchain/langgraph";
import { assertDishAllowedForProfile } from "../../cart/cart.service";
import { dietToDb } from "../../users/user.service";
import type { DietInput } from "../../users/user.validation";
import { toolErrorMessage } from "../agent.errors";
import type { AgentStateType } from "../agent.state";
import {
  runtimeFromConfig,
  type AgentCustomEvent,
  type CartSnapshotFacts,
  type ToolTraceEntry,
} from "../agent.types";
import {
  invokeMcpTool,
  LLM_EXCLUDED_TOOLS,
} from "../services/mcp-client.service";

export interface RestaurantSearchItem {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  isOpen: boolean;
  isAvailable: boolean;
  priceBand: number;
}

export interface MenuDishItem {
  id: string;
  restaurantId: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

interface CartResponseFacts {
  id: string | null;
  restaurant: { id: string; name: string } | null;
  items: CartSnapshotFacts["items"];
  subtotal: number;
  totalItemCount: number;
}

export type SafeWriter = ((event: AgentCustomEvent) => void) | null;

export function safeWriter(): SafeWriter {
  try {
    return getWriter() as (event: AgentCustomEvent) => void;
  } catch {
    return null;
  }
}

/**
 * Invokes one MCP tool with trace + streaming events. `place_order`
 * is refused here by construction: it may only be invoked by the
 * deterministic order-placement node after explicit approval.
 */
export async function tracedInvoke<T>(
  tools: Map<string, DynamicStructuredTool>,
  name: string,
  args: Record<string, unknown>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
): Promise<T> {
  if ((LLM_EXCLUDED_TOOLS as readonly string[]).includes(name)) {
    throw new Error("place_order is only available through the approval flow");
  }
  writer?.({ type: "tool_start", tool: name });
  const startedAt = Date.now();
  try {
    const result = await invokeMcpTool<T>(tools, name, args);
    const durationMs = Date.now() - startedAt;
    trace.push({ tool: name, ok: true, durationMs });
    writer?.({ type: "tool_result", tool: name, ok: true, durationMs });
    return result.structured;
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    trace.push({ tool: name, ok: false, durationMs });
    writer?.({ type: "tool_result", tool: name, ok: false, durationMs });
    throw err;
  }
}

const DB_VEG_TYPE: Record<string, string> = {
  veg: "VEG",
  egg: "EGG",
  nonveg: "NONVEG",
};

function dishAllowed(state: AgentStateType, dish: MenuDishItem): boolean {
  if (state.profileDiet === null) return false;
  try {
    assertDishAllowedForProfile(
      dietToDb(state.profileDiet as DietInput),
      state.effectiveAllergens,
      {
        vegType: DB_VEG_TYPE[dish.vegType] ?? dish.vegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
      },
    );
    return true;
  } catch {
    return false;
  }
}

function spiceAllowed(
  preference: string | undefined,
  spiceLevel: number,
): boolean {
  if (preference === "mild") return spiceLevel <= 2;
  if (preference === "medium") return spiceLevel === 3;
  if (preference === "hot") return spiceLevel >= 4;
  return true;
}

function toCartSnapshot(cart: CartResponseFacts): CartSnapshotFacts {
  return {
    restaurantId: cart.restaurant?.id ?? null,
    restaurantName: cart.restaurant?.name ?? null,
    items: cart.items,
    subtotal: cart.subtotal,
    totalItemCount: cart.totalItemCount,
  };
}

function requireTools(
  config?: RunnableConfig,
): Map<string, DynamicStructuredTool> {
  const { mcpTools } = runtimeFromConfig(config);
  if (!mcpTools) {
    throw new Error("MCP tools are not available for this request");
  }
  return mcpTools;
}

/**
 * Deterministic executor for discovery/cart/tracking intents. The
 * LLM-structured intent selects the action; this node performs the
 * MCP calls and re-checks every dish with the cart service's own
 * diet/allergen rule before adding. Prices and availability always
 * come from backend tool results.
 */
export async function toolExecutionNode(
  state: AgentStateType,
  config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const trace: ToolTraceEntry[] = [];
  const writer = safeWriter();
  let tools: Map<string, DynamicStructuredTool>;
  try {
    tools = requireTools(config);
  } catch {
    return {
      errorMessage:
        "I couldn't connect to the ordering service. Please try again in a moment.",
      turnOutcome: "error",
      toolTrace: trace,
    };
  }

  const intent = state.intent;
  if (intent === null) {
    return {
      errorMessage: "I didn't understand that request.",
      turnOutcome: "error",
      toolTrace: trace,
    };
  }

  try {
    switch (intent.action) {
      case "search_restaurants": {
        const restaurants = await tracedInvoke<{
          items: RestaurantSearchItem[];
        }>(
          tools,
          "search_restaurants",
          {
            ...(state.effectiveCity !== null
              ? { city: state.effectiveCity }
              : {}),
            ...(intent.cuisine !== undefined
              ? { cuisine: intent.cuisine }
              : {}),
            ...(intent.restaurantName !== undefined
              ? { query: intent.restaurantName }
              : {}),
          },
          trace,
          writer,
        );
        const open = restaurants.items.filter((r) => r.isAvailable);
        return {
          turnOutcome: open.length > 0 ? "restaurants_found" : "no_match",
          turnFacts: {
            restaurants: open.slice(0, 5).map((r) => ({
              id: r.id,
              name: r.name,
              cuisine: r.cuisine,
              rating: r.rating,
            })),
          },
          toolTrace: trace,
        };
      }

      case "view_cart": {
        const cart = await tracedInvoke<CartResponseFacts>(
          tools,
          "view_cart",
          {},
          trace,
          writer,
        );
        const snapshot = toCartSnapshot(cart);
        return {
          cartSnapshot: snapshot,
          selectedRestaurantId: snapshot.restaurantId,
          selectedDishIds: snapshot.items.map((i) => i.dishId),
          turnOutcome: "cart_viewed",
          turnFacts: { cart: snapshot },
          toolTrace: trace,
        };
      }

      case "track_order": {
        const orderId = intent.orderId ?? state.lastOrderId;
        if (!orderId) {
          return {
            pendingClarification:
              "Which order do you mean? I don't have a recent order in this conversation — paste the order ID and I'll track it.",
            turnOutcome: "clarification",
            toolTrace: trace,
          };
        }
        const tracked = await tracedInvoke<{
          orderId: string;
          status: string;
          estimatedDeliveryAt: string | null;
          total: number;
          restaurant: { name: string };
          cancellable: boolean;
        }>(tools, "track_order", { orderId }, trace, writer);
        return {
          turnOutcome: "order_tracked",
          turnFacts: {
            orderId: tracked.orderId,
            status: tracked.status,
            estimatedDeliveryAt: tracked.estimatedDeliveryAt,
            total: tracked.total,
            restaurantName: tracked.restaurant.name,
            cancellable: tracked.cancellable,
          },
          toolTrace: trace,
        };
      }

      case "cancel_order": {
        const orderId = intent.orderId ?? state.lastOrderId;
        if (!orderId) {
          return {
            pendingClarification:
              "Which order should I cancel? I don't have a recent order in this conversation — paste the order ID.",
            turnOutcome: "clarification",
            toolTrace: trace,
          };
        }
        const cancelled = await tracedInvoke<{ id: string; status: string }>(
          tools,
          "cancel_order",
          { orderId },
          trace,
          writer,
        );
        return {
          turnOutcome:
            cancelled.status === "CANCELLED"
              ? "order_cancelled"
              : "order_tracked",
          turnFacts: { orderId: cancelled.id, status: cancelled.status },
          toolTrace: trace,
        };
      }

      case "find_dish":
      case "add_to_cart":
      case "chat": {
        return await executeDishFlow(state, tools, trace, writer);
      }

      case "checkout": {
        // Routed to checkout-preview by the graph; defensive fallback.
        return {
          turnOutcome: "error",
          errorMessage: 'Please say "checkout" when your cart is ready.',
          toolTrace: trace,
        };
      }
    }
  } catch (err) {
    return {
      errorMessage: toolErrorMessage(err),
      turnOutcome: "error",
      toolTrace: trace,
    };
  }
}

async function executeDishFlow(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
): Promise<Partial<AgentStateType>> {
  const intent = state.intent!;

  // Fresh cart first: quantity referents ("make it three") and
  // restaurant consistency need current backend state, not memory.
  const cartBefore = await tracedInvoke<CartResponseFacts>(
    tools,
    "view_cart",
    {},
    trace,
    writer,
  );
  const cartSnapshotBefore = toCartSnapshot(cartBefore);

  const searchArgs: Record<string, unknown> = {};
  if (state.effectiveCity !== null) searchArgs["city"] = state.effectiveCity;
  if (intent.cuisine !== undefined) searchArgs["cuisine"] = intent.cuisine;
  if (intent.restaurantName !== undefined) {
    searchArgs["query"] = intent.restaurantName;
  }
  const search = await tracedInvoke<{ items: RestaurantSearchItem[] }>(
    tools,
    "search_restaurants",
    searchArgs,
    trace,
    writer,
  );
  const openRestaurants = search.items.filter((r) => r.isAvailable);

  const orderedCandidates: RestaurantSearchItem[] = [];
  const preferredId = intent.restaurantId ?? state.selectedRestaurantId;
  if (preferredId) {
    const preferred = openRestaurants.find((r) => r.id === preferredId);
    if (preferred) {
      orderedCandidates.push(preferred);
    } else if (cartSnapshotBefore.restaurantId === preferredId) {
      orderedCandidates.push({
        id: preferredId,
        name: cartSnapshotBefore.restaurantName ?? preferredId,
        city: state.effectiveCity ?? "",
        cuisine: "",
        rating: 0,
        isOpen: true,
        isAvailable: true,
        priceBand: 2,
      });
    }
  }
  for (const restaurant of openRestaurants) {
    if (!orderedCandidates.some((r) => r.id === restaurant.id)) {
      orderedCandidates.push(restaurant);
    }
  }

  const vegTypeFilter =
    state.profileDiet === "veg" ? ("veg" as const) : undefined;
  const jainFilter = state.profileDiet === "jain" ? true : undefined;

  let picked: { dish: MenuDishItem; restaurant: RestaurantSearchItem } | null =
    null;
  for (const restaurant of orderedCandidates) {
    let menu: { items: MenuDishItem[] };
    try {
      menu = await tracedInvoke<{ items: MenuDishItem[] }>(
        tools,
        "get_menu",
        {
          restaurantId: restaurant.id,
          ...(intent.dishSearch !== undefined
            ? { search: intent.dishSearch }
            : {}),
          ...(vegTypeFilter !== undefined ? { vegType: vegTypeFilter } : {}),
          ...(jainFilter !== undefined ? { jainFriendly: jainFilter } : {}),
          ...(state.effectiveAllergens.length > 0
            ? { excludeAllergens: state.effectiveAllergens }
            : {}),
        },
        trace,
        writer,
      );
    } catch {
      continue;
    }
    for (const dish of menu.items) {
      if (intent.dishId !== undefined && dish.id !== intent.dishId) continue;
      if (!dishAllowed(state, dish)) continue;
      if (!spiceAllowed(intent.spicePreference, dish.spiceLevel)) continue;
      if (
        intent.maxPricePerItem !== undefined &&
        dish.price > intent.maxPricePerItem
      ) {
        continue;
      }
      picked = { dish, restaurant };
      break;
    }
    if (picked) break;
  }

  if (!picked) {
    return {
      cartSnapshot: cartSnapshotBefore,
      pendingClarification:
        "I couldn't find a dish that matches your diet, allergens and preferences in open restaurants right now. Try a different dish or cuisine?",
      turnOutcome: "no_match",
      toolTrace: trace,
    };
  }

  const { dish, restaurant } = picked;
  const desiredQuantity = intent.quantity ?? 1;
  const currentQuantity =
    cartSnapshotBefore.items.find((i) => i.dishId === dish.id)?.quantity ?? 0;
  const quantityToAdd =
    intent.quantityMode === "total"
      ? desiredQuantity - currentQuantity
      : desiredQuantity;

  if (quantityToAdd <= 0) {
    return {
      cartSnapshot: cartSnapshotBefore,
      selectedRestaurantId: restaurant.id,
      turnOutcome: "already_in_cart",
      turnFacts: {
        dishName: dish.name,
        quantity: currentQuantity,
        cartSubtotal: cartSnapshotBefore.subtotal,
      },
      toolTrace: trace,
    };
  }

  const cartAfter = await tracedInvoke<CartResponseFacts>(
    tools,
    "add_to_cart",
    { dishId: dish.id, quantity: quantityToAdd },
    trace,
    writer,
  );
  const snapshot = toCartSnapshot(cartAfter);

  return {
    cartSnapshot: snapshot,
    selectedRestaurantId: restaurant.id,
    selectedDishIds: snapshot.items.map((i) => i.dishId),
    turnOutcome: "dish_added",
    turnFacts: {
      dishId: dish.id,
      dishName: dish.name,
      dishPrice: dish.price,
      spiceLevel: dish.spiceLevel,
      quantityAdded: quantityToAdd,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      cartSubtotal: snapshot.subtotal,
      cartTotalItemCount: snapshot.totalItemCount,
    },
    toolTrace: trace,
  };
}
