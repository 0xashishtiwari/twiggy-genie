import type { DynamicStructuredTool } from "@langchain/core/tools";
import type { RunnableConfig } from "@langchain/core/runnables";
import { getWriter } from "@langchain/langgraph";
import { assertDishAllowedForProfile } from "../../cart/cart.service";
import { estimateDelivery } from "../../checkout/delivery-estimator";
import * as orderService from "../../orders/order.service";
import { dietToDb } from "../../users/user.service";
import type { DietInput } from "../../users/user.validation";
import * as userService from "../../users/user.service";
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
import { loadUsualFacts } from "../services/usual.service";

export interface RestaurantSearchItem {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  lat: number;
  lng: number;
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

export interface RecommendationDish {
  dishId: string;
  restaurantId: string;
  dishName: string;
  restaurantName: string;
  price: number;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  prepMinutes: number;
  rating: number;
  available: boolean;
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
/**
 * One-line human-readable outcome for a tool result, shown next to
 * the step in the client's trace (e.g. "12 items", "3 items · ₹640",
 * order status). Derived only from structured backend facts.
 */
export function toolResultDetail(result: unknown): string | undefined {
  if (result === null || typeof result !== "object") return undefined;
  const record = result as Record<string, unknown>;
  const items = Array.isArray(record["items"]) ? record["items"] : null;
  if (items !== null && typeof record["total"] === "number") {
    return `${items.length} item${items.length === 1 ? "" : "s"} · ₹${record["total"]}`;
  }
  if (items !== null) {
    return `${items.length} item${items.length === 1 ? "" : "s"}`;
  }
  if (typeof record["status"] === "string" && record["status"].length > 0) {
    return record["status"];
  }
  return undefined;
}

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
    const detail = toolResultDetail(result.structured);
    writer?.({
      type: "tool_result",
      tool: name,
      ok: true,
      durationMs,
      ...(detail !== undefined ? { detail } : {}),
    });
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

export function dishAllowed(
  state: AgentStateType,
  dish: MenuDishItem,
): boolean {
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

export function toCartSnapshot(cart: CartResponseFacts): CartSnapshotFacts {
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

function menuArgs(
  state: AgentStateType,
  restaurantId: string,
  dishSearch?: string,
): Record<string, unknown> {
  return {
    restaurantId,
    ...(dishSearch !== undefined ? { search: dishSearch } : {}),
    ...(state.profileDiet === "veg" ? { vegType: "veg" as const } : {}),
    ...(state.profileDiet === "jain" || state.intent?.jainOnly === true
      ? { jainFriendly: true }
      : {}),
    ...(state.effectiveAllergens.length > 0
      ? { excludeAllergens: state.effectiveAllergens }
      : {}),
  };
}

function toRecommendation(
  dish: MenuDishItem,
  restaurant: RestaurantSearchItem,
): RecommendationDish {
  return {
    dishId: dish.id,
    restaurantId: restaurant.id,
    dishName: dish.name,
    restaurantName: restaurant.name,
    price: dish.price,
    vegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
    spiceLevel: dish.spiceLevel,
    allergens: dish.allergens,
    prepMinutes: dish.prepMinutes,
    rating: dish.rating,
    available: restaurant.isAvailable,
  };
}

interface CollectResult {
  dishes: RecommendationDish[];
  failures: number;
  searched: number;
  firstError: unknown;
}

/**
 * Collects compliant dishes across restaurants (menu-search server
 * side + client-side diet/spice/price/ETA rechecks). Per-restaurant
 * failures are counted so genuine zero results can be distinguished
 * from tool failures by the caller.
 */
async function collectDishes(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
  options: {
    restaurants: RestaurantSearchItem[];
    dishSearch?: string;
    dishId?: string;
    maxResults: number;
    excludeDishIds?: string[];
  },
): Promise<CollectResult> {
  const intent = state.intent;
  const collected: RecommendationDish[] = [];
  let failures = 0;
  let searched = 0;
  let firstError: unknown;

  // Fetch menus in bounded-concurrency windows instead of one
  // restaurant at a time: a sequential scan of a large pool (worst
  // case a no-results turn, which scans everything twice) made
  // discovery take seconds of serial MCP round-trips. Windows are
  // processed in pool order, so results remain deterministic.
  const MENU_CONCURRENCY = 6;
  const windows: RestaurantSearchItem[][] = [];
  for (let i = 0; i < options.restaurants.length; i += MENU_CONCURRENCY) {
    windows.push(options.restaurants.slice(i, i + MENU_CONCURRENCY));
  }

  for (const window of windows) {
    if (collected.length >= options.maxResults) break;
    const outcomes = await Promise.all(
      window.map(async (restaurant) => {
        try {
          const menu = await tracedInvoke<{ items: MenuDishItem[] }>(
            tools,
            "get_menu",
            menuArgs(state, restaurant.id, options.dishSearch),
            trace,
            writer,
          );
          return { restaurant, menu, error: null as unknown };
        } catch (err) {
          return { restaurant, menu: null, error: err as unknown };
        }
      }),
    );
    for (const outcome of outcomes) {
      if (collected.length >= options.maxResults) break;
      if (outcome.error !== null || outcome.menu === null) {
        failures += 1;
        firstError ??= outcome.error;
        continue;
      }
      const { restaurant, menu } = outcome;
      searched += 1;
      for (const dish of menu.items) {
        if (
          options.excludeDishIds !== undefined &&
          options.excludeDishIds.includes(dish.id)
        ) {
          continue;
        }
        if (options.dishId !== undefined && dish.id !== options.dishId)
          continue;
        if (
          intent?.jainOnly === true &&
          !(dish.vegType === "veg" && dish.jainFriendly)
        ) {
          continue;
        }
        if (!dishAllowed(state, dish)) continue;
        if (!spiceAllowed(intent?.spicePreference, dish.spiceLevel)) continue;
        if (
          intent?.maxPricePerItem !== undefined &&
          dish.price > intent.maxPricePerItem
        ) {
          continue;
        }
        if (
          intent?.etaMinutes !== undefined &&
          state.profileLatitude !== null &&
          state.profileLongitude !== null
        ) {
          const estimate = estimateDelivery({
            restaurantLat: restaurant.lat,
            restaurantLng: restaurant.lng,
            deliveryLat: state.profileLatitude,
            deliveryLng: state.profileLongitude,
            prepMinutes: dish.prepMinutes,
          });
          if (estimate.totalMinutes > intent.etaMinutes) continue;
        }
        collected.push(toRecommendation(dish, restaurant));
        if (collected.length >= options.maxResults) break;
      }
    }
  }
  return { dishes: collected, failures, searched, firstError };
}

async function searchPool(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
  args: Record<string, unknown>,
): Promise<RestaurantSearchItem[]> {
  const result = await tracedInvoke<{ items: RestaurantSearchItem[] }>(
    tools,
    "search_restaurants",
    { limit: 100, ...args },
    trace,
    writer,
  );
  return result.items.filter((r) => r.isAvailable);
}

/**
 * City-filtered pool with fallback: an unknown/aliased city must
 * never silently eliminate all results. When the city-filtered pool
 * is empty, retry without the city constraint and flag it so the
 * response can be transparent about broadening.
 */
async function searchPoolWithCityFallback(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
  args: Record<string, unknown>,
): Promise<{ pool: RestaurantSearchItem[]; cityFallback: boolean }> {
  const pool = await searchPool(state, tools, trace, writer, args);
  if (pool.length === 0 && state.effectiveCity !== null && "city" in args) {
    const retryArgs = { ...args };
    delete retryArgs["city"];
    const retry = await searchPool(state, tools, trace, writer, retryArgs);
    return { pool: retry, cityFallback: true };
  }
  return { pool, cityFallback: false };
}

function stubRestaurant(
  state: AgentStateType,
  id: string,
): RestaurantSearchItem {
  return {
    id,
    name: state.cartSnapshot?.restaurantName ?? id,
    city: state.effectiveCity ?? "",
    cuisine: "",
    lat: 0,
    lng: 0,
    rating: 0,
    isOpen: true,
    isAvailable: true,
    priceBand: 2,
  };
}

/**
 * Deterministic executor for discovery/cart/tracking/preference
 * intents. Discovery returns structured recommendations via a
 * `recommendations` stream event (real catalogue records) instead
 * of relying on the assistant text mentioning dish names.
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
      case "GENERAL_CONVERSATION":
      case "ASSISTANT_IDENTITY":
      case "CLARIFICATION":
        return { turnOutcome: "general", toolTrace: trace };

      case "PREFERENCE_UPDATE": {
        const changed: string[] = [];
        const payload: Parameters<typeof userService.updateMe>[1] = {};
        if (intent.diet) {
          payload.diet = intent.diet;
          changed.push("diet");
        }
        if (intent.city) {
          payload.city = intent.city;
          changed.push("city");
        }
        if (intent.budget !== undefined) {
          payload.defaultBudget = intent.budget;
          changed.push("budget");
        }
        if ((intent.allergensToAvoid?.length ?? 0) > 0) {
          payload.allergens = state.effectiveAllergens;
          changed.push("allergens");
        }
        if (changed.length === 0) {
          return { turnOutcome: "general", toolTrace: trace };
        }
        await userService.updateMe(state.userId, payload);
        return {
          turnOutcome: "preference_updated",
          turnFacts: { changedFields: changed },
          toolTrace: trace,
        };
      }

      case "RESTAURANT_DISCOVERY": {
        const args: Record<string, unknown> = {};
        if (state.effectiveCity !== null) args["city"] = state.effectiveCity;
        if (intent.cuisine !== undefined) args["cuisine"] = intent.cuisine;
        if (intent.restaurantName !== undefined) {
          args["query"] = intent.restaurantName;
        }
        const open = await searchPool(state, tools, trace, writer, args);
        const restaurants = open.slice(0, 10).map((r) => ({
          restaurantId: r.id,
          restaurantName: r.name,
          city: r.city,
          cuisine: r.cuisine,
          rating: r.rating,
          isAvailable: r.isAvailable,
          priceBand: r.priceBand,
        }));
        if (restaurants.length > 0) {
          writer?.({ type: "recommendations", restaurants });
        }
        return {
          turnOutcome:
            restaurants.length > 0 ? "restaurants_found" : "no_results",
          turnFacts: { restaurants },
          toolTrace: trace,
        };
      }

      case "MENU_LOOKUP": {
        return await executeMenuLookup(state, tools, trace, writer);
      }

      case "USUAL_ORDER": {
        return await executeUsualOrder(state, tools, trace, writer);
      }

      case "FOOD_DISCOVERY": {
        return await executeDiscovery(state, tools, trace, writer);
      }

      case "CART_VIEW": {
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

      case "CART_MODIFICATION": {
        return await executeCartModification(state, tools, trace, writer);
      }

      case "ORDER_TRACKING": {
        const orderId =
          intent.orderId ??
          state.lastOrderId ??
          (await latestOrderId(state.userId));
        if (!orderId) {
          return { turnOutcome: "no_orders", toolTrace: trace };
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
          lastOrderId: tracked.orderId,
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

      case "ORDER_CANCELLATION": {
        const orderId =
          intent.orderId ??
          state.lastOrderId ??
          (await latestActiveOrderId(state, trace));
        if (orderId === "ambiguous") {
          return {
            pendingClarification:
              "You have more than one active order. Which order ID should I cancel?",
            turnOutcome: "clarification",
            toolTrace: trace,
          };
        }
        if (!orderId) {
          return { turnOutcome: "no_orders", toolTrace: trace };
        }
        const cancelled = await tracedInvoke<{ id: string; status: string }>(
          tools,
          "cancel_order",
          { orderId },
          trace,
          writer,
        );
        return {
          lastOrderId: cancelled.id,
          turnOutcome:
            cancelled.status === "CANCELLED"
              ? "order_cancelled"
              : "order_tracked",
          turnFacts: { orderId: cancelled.id, status: cancelled.status },
          toolTrace: trace,
        };
      }

      case "ORDER_PREVIEW":
      case "ORDER_APPROVAL":
        return {
          errorMessage: 'Please say "checkout" when your cart is ready.',
          turnOutcome: "error",
          toolTrace: trace,
        };
    }
  } catch (err) {
    return {
      errorMessage: toolErrorMessage(err),
      turnOutcome: "error",
      toolTrace: trace,
    };
  }
}

async function latestOrderId(userId: string): Promise<string | null> {
  const list = await orderService.listOrders(userId, { limit: 1 });
  return list.items[0]?.id ?? null;
}

async function latestActiveOrderId(
  state: AgentStateType,
  _trace: ToolTraceEntry[],
): Promise<string | null | "ambiguous"> {
  const list = await orderService.listOrders(state.userId, { limit: 5 });
  const active = list.items.filter(
    (o) => o.status === "PLACED" || o.status === "ACCEPTED",
  );
  if (active.length === 0) return null;
  if (active.length > 1) return "ambiguous";
  return active[0]?.id ?? null;
}

async function executeDiscovery(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
): Promise<Partial<AgentStateType>> {
  const intent = state.intent!;
  const poolArgs: Record<string, unknown> = {};
  if (state.effectiveCity !== null) poolArgs["city"] = state.effectiveCity;
  if (intent.cuisine !== undefined) poolArgs["cuisine"] = intent.cuisine;
  const { pool, cityFallback } = await searchPoolWithCityFallback(
    state,
    tools,
    trace,
    writer,
    poolArgs,
  );
  if (process.env["AGENT_DEBUG"] === "1") {
    console.log(
      "[debug-discovery]",
      JSON.stringify({
        poolArgs,
        poolSize: pool.length,
        effectiveCity: state.effectiveCity,
        profileDiet: state.profileDiet,
        effectiveAllergens: state.effectiveAllergens,
        intent,
      }),
    );
  }

  const phases: (string | undefined)[] =
    intent.dishSearch !== undefined
      ? [intent.dishSearch, undefined]
      : [undefined];

  let failures = 0;
  let searched = 0;
  let firstError: unknown;
  let collected: RecommendationDish[] = [];
  let broadened = cityFallback;
  for (let phaseIndex = 0; phaseIndex < phases.length; phaseIndex += 1) {
    const result = await collectDishes(state, tools, trace, writer, {
      restaurants: pool,
      dishSearch: phases[phaseIndex],
      maxResults: 6,
      excludeDishIds: intent.excludeDishIds,
    });
    failures += result.failures;
    searched += result.searched;
    firstError ??= result.firstError;
    if (process.env["AGENT_DEBUG"] === "1") {
      console.log(
        "[debug-phase]",
        JSON.stringify({
          phase: phases[phaseIndex] ?? null,
          found: result.dishes.length,
          failures: result.failures,
          searched: result.searched,
          firstError:
            result.firstError instanceof Error
              ? result.firstError.message.slice(0, 300)
              : String(result.firstError ?? ""),
        }),
      );
    }
    if (result.dishes.length > 0) {
      collected = result.dishes;
      broadened = broadened || phaseIndex > 0;
      break;
    }
  }

  // Cuisine-restricted pools can be dry even when the city has
  // compliant alternatives — broaden to the whole city before
  // declaring no results.
  if (collected.length === 0 && intent.cuisine !== undefined) {
    const cityPool = await searchPool(state, tools, trace, writer, {
      ...(state.effectiveCity !== null ? { city: state.effectiveCity } : {}),
    });
    const widened = await collectDishes(state, tools, trace, writer, {
      restaurants: cityPool,
      maxResults: 6,
      excludeDishIds: intent.excludeDishIds,
    });
    failures += widened.failures;
    searched += widened.searched;
    firstError ??= widened.firstError;
    if (widened.dishes.length > 0) {
      collected = widened.dishes;
      broadened = true;
    }
  }

  if (collected.length === 0) {
    if (failures > 0 && searched === 0) {
      // Every menu lookup failed: surface the real backend error
      // instead of a misleading "no results".
      throw firstError instanceof Error
        ? firstError
        : new Error("menu_lookup_failed");
    }
    return {
      turnOutcome: "no_results",
      turnFacts: {
        query: intent.dishSearch ?? "matching dishes",
        searchedRestaurants: searched,
      },
      toolTrace: trace,
    };
  }

  writer?.({ type: "recommendations", dishes: collected });
  return {
    lastRecommendedDishIds: collected.map((d) => d.dishId),
    lastRecommendedDishes: collected.map((d) => ({
      dishId: d.dishId,
      dishName: d.dishName,
      restaurantName: d.restaurantName,
      price: d.price,
    })),
    lastDishQuery: intent.dishSearch ?? null,
    lastMaxPricePerItem: intent.maxPricePerItem ?? null,
    turnOutcome: "dishes_found",
    turnFacts: {
      query: intent.dishSearch ?? null,
      alternatives: broadened,
      cityFallback,
      count: collected.length,
      restaurantCount: new Set(collected.map((d) => d.restaurantId)).size,
      maxPricePerItem: intent.maxPricePerItem ?? null,
      highlight: collected[0]
        ? {
            dishName: collected[0].dishName,
            restaurantName: collected[0].restaurantName,
            price: collected[0].price,
            rating: collected[0].rating,
          }
        : null,
      dishes: collected.map((d) => ({
        dishId: d.dishId,
        dishName: d.dishName,
        restaurantName: d.restaurantName,
        price: d.price,
        rating: d.rating,
      })),
    },
    toolTrace: trace,
  };
}

async function executeMenuLookup(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
): Promise<Partial<AgentStateType>> {
  const intent = state.intent!;
  let restaurant: RestaurantSearchItem | null = null;

  const targetId =
    intent.restaurantId ??
    state.selectedRestaurantId ??
    state.cartSnapshot?.restaurantId ??
    null;

  if (targetId) {
    restaurant =
      targetId === state.cartSnapshot?.restaurantId
        ? stubRestaurant(state, targetId)
        : { ...stubRestaurant(state, targetId), name: targetId };
    // Prefer real facts when the restaurant is in the city's pool.
    const pool = await searchPool(state, tools, trace, writer, {
      ...(state.effectiveCity !== null ? { city: state.effectiveCity } : {}),
    }).catch(() => [] as RestaurantSearchItem[]);
    const found = pool.find((r) => r.id === targetId);
    if (found) restaurant = found;
  } else if (intent.restaurantName !== undefined) {
    const { pool } = await searchPoolWithCityFallback(
      state,
      tools,
      trace,
      writer,
      {
        query: intent.restaurantName,
        ...(state.effectiveCity !== null ? { city: state.effectiveCity } : {}),
      },
    );
    restaurant =
      pool.find(
        (r) => r.name.toLowerCase() === intent.restaurantName!.toLowerCase(),
      ) ??
      pool[0] ??
      null;
  }

  if (!restaurant) {
    return {
      pendingClarification:
        "Which restaurant's menu would you like to see? Name one and I'll open it.",
      turnOutcome: "clarification",
      toolTrace: trace,
    };
  }

  const menu = await tracedInvoke<{ items: MenuDishItem[] }>(
    tools,
    "get_menu",
    menuArgs(state, restaurant.id, intent.dishSearch),
    trace,
    writer,
  );
  const dishes = menu.items
    .filter((dish) => dishAllowed(state, dish))
    .map((dish) => toRecommendation(dish, restaurant!));

  if (dishes.length > 0) {
    writer?.({ type: "recommendations", dishes });
  }
  return {
    selectedRestaurantId: restaurant.id,
    lastRecommendedDishIds: dishes.map((d) => d.dishId),
    lastRecommendedDishes: dishes.map((d) => ({
      dishId: d.dishId,
      dishName: d.dishName,
      restaurantName: d.restaurantName,
      price: d.price,
    })),
    turnOutcome: dishes.length > 0 ? "menu_found" : "no_results",
    turnFacts: {
      restaurantName: restaurant.name,
      count: dishes.length,
      query: intent.dishSearch ?? "menu dishes",
    },
    toolTrace: trace,
  };
}

/**
 * Preference memory: re-adds the user's usual (latest order at their
 * favourite restaurant, or at a named restaurant) to the cart.
 * Items are added sequentially because they all mutate the same
 * single-restaurant cart. Diet/allergen rechecks still run inside
 * add_to_cart; a cart holding another restaurant surfaces the
 * backend's own error wording via the caller's catch.
 */
async function executeUsualOrder(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
): Promise<Partial<AgentStateType>> {
  const intent = state.intent!;
  const usual =
    state.usualFacts ??
    (await loadUsualFacts(state.userId, intent.restaurantName).catch(
      () => null,
    ));
  if (usual === null || usual.items.length === 0) {
    return {
      usualFacts: null,
      turnOutcome: "no_usual",
      turnFacts: {},
      toolTrace: trace,
    };
  }

  let cartAfter: CartResponseFacts | null = null;
  for (const item of usual.items) {
    cartAfter = await tracedInvoke<CartResponseFacts>(
      tools,
      "add_to_cart",
      { dishId: item.dishId, quantity: item.quantity },
      trace,
      writer,
    );
  }
  const snapshot = toCartSnapshot(cartAfter!);
  return {
    usualFacts: usual,
    cartSnapshot: snapshot,
    selectedRestaurantId: usual.restaurantId,
    selectedDishIds: snapshot.items.map((i) => i.dishId),
    turnOutcome: "usual_added",
    turnFacts: {
      restaurantName: usual.restaurantName,
      orderCount: usual.orderCount,
      items: usual.items.map((item) => ({
        dishName: item.dishName,
        quantity: item.quantity,
      })),
      cartSubtotal: snapshot.subtotal,
      cartTotalItemCount: snapshot.totalItemCount,
    },
    toolTrace: trace,
  };
}

async function executeCartModification(
  state: AgentStateType,
  tools: Map<string, DynamicStructuredTool>,
  trace: ToolTraceEntry[],
  writer: SafeWriter,
): Promise<Partial<AgentStateType>> {
  const intent = state.intent!;

  if (intent.cartOperation === "remove" || intent.cartOperation === "clear") {
    return {
      turnOutcome: "unsupported_cart_action",
      turnFacts: { operation: intent.cartOperation },
      toolTrace: trace,
    };
  }

  const cartBefore = await tracedInvoke<CartResponseFacts>(
    tools,
    "view_cart",
    {},
    trace,
    writer,
  );
  const cartSnapshotBefore = toCartSnapshot(cartBefore);

  // Resolve target dish: ordinal → explicit id → selected/cart dish →
  // discovery search.
  let resolved: RecommendationDish | null = null;
  const ordinalId =
    intent.ordinal !== undefined
      ? state.lastRecommendedDishIds[intent.ordinal - 1]
      : undefined;
  const directId = ordinalId ?? intent.dishId;

  if (directId !== undefined) {
    const knownRestaurantIds = [
      ...new Set(
        [
          intent.restaurantId,
          state.selectedRestaurantId,
          cartSnapshotBefore.restaurantId,
        ].filter((v): v is string => typeof v === "string"),
      ),
    ];
    for (const restaurantId of knownRestaurantIds) {
      const menu = await tracedInvoke<{ items: MenuDishItem[] }>(
        tools,
        "get_menu",
        menuArgs(state, restaurantId, undefined),
        trace,
        writer,
      ).catch(() => null);
      const dish = menu?.items.find((d) => d.id === directId);
      if (dish && dishAllowed(state, dish)) {
        resolved = toRecommendation(dish, stubRestaurant(state, restaurantId));
        break;
      }
    }
    if (!resolved) {
      const pool = await searchPool(state, tools, trace, writer, {
        ...(state.effectiveCity !== null ? { city: state.effectiveCity } : {}),
        ...(intent.cuisine !== undefined ? { cuisine: intent.cuisine } : {}),
      });
      const collected = await collectDishes(state, tools, trace, writer, {
        restaurants: pool,
        dishId: directId,
        maxResults: 1,
      });
      resolved = collected.dishes[0] ?? null;
    }
  } else if (
    intent.dishSearch === undefined &&
    state.selectedDishIds.length > 0
  ) {
    const dishId = state.selectedDishIds[0]!;
    const inCart = cartSnapshotBefore.items.find((i) => i.dishId === dishId);
    if (inCart) {
      resolved = {
        dishId,
        restaurantId: cartSnapshotBefore.restaurantId ?? "",
        dishName: inCart.dishName,
        restaurantName: cartSnapshotBefore.restaurantName ?? "",
        price: inCart.unitPrice,
        vegType: "veg",
        jainFriendly: false,
        spiceLevel: 0,
        allergens: [],
        prepMinutes: 0,
        rating: 0,
        available: true,
      };
    }
  }

  if (!resolved && intent.dishSearch !== undefined) {
    const poolArgs: Record<string, unknown> = {};
    if (state.effectiveCity !== null) poolArgs["city"] = state.effectiveCity;
    if (intent.cuisine !== undefined) poolArgs["cuisine"] = intent.cuisine;
    if (intent.restaurantName !== undefined) {
      poolArgs["query"] = intent.restaurantName;
    }
    const { pool } = await searchPoolWithCityFallback(
      state,
      tools,
      trace,
      writer,
      poolArgs,
    );
    const phases: (string | undefined)[] = [intent.dishSearch, undefined];
    for (const phase of phases) {
      const collected = await collectDishes(state, tools, trace, writer, {
        restaurants: pool,
        dishSearch: phase,
        maxResults: 1,
      });
      if (collected.dishes.length > 0) {
        resolved = collected.dishes[0] ?? null;
        break;
      }
    }
  }

  if (!resolved) {
    return {
      cartSnapshot: cartSnapshotBefore,
      turnOutcome: "no_results",
      turnFacts: {
        query: intent.dishSearch ?? "matching dishes",
      },
      toolTrace: trace,
    };
  }

  const desiredQuantity = intent.quantity ?? 1;
  const currentQuantity =
    cartSnapshotBefore.items.find((i) => i.dishId === resolved!.dishId)
      ?.quantity ?? 0;
  const quantityToAdd =
    intent.quantityMode === "total"
      ? desiredQuantity - currentQuantity
      : desiredQuantity;

  if (quantityToAdd <= 0) {
    return {
      cartSnapshot: cartSnapshotBefore,
      selectedRestaurantId: resolved.restaurantId,
      turnOutcome: "already_in_cart",
      turnFacts: {
        dishName: resolved.dishName,
        quantity: currentQuantity,
        cartSubtotal: cartSnapshotBefore.subtotal,
      },
      toolTrace: trace,
    };
  }

  const cartAfter = await tracedInvoke<CartResponseFacts>(
    tools,
    "add_to_cart",
    { dishId: resolved.dishId, quantity: quantityToAdd },
    trace,
    writer,
  );
  const snapshot = toCartSnapshot(cartAfter);

  return {
    cartSnapshot: snapshot,
    selectedRestaurantId: resolved.restaurantId,
    selectedDishIds: snapshot.items.map((i) => i.dishId),
    turnOutcome: "dish_added",
    turnFacts: {
      dishId: resolved.dishId,
      dishName: resolved.dishName,
      dishPrice: resolved.price,
      spiceLevel: resolved.spiceLevel,
      quantityAdded: quantityToAdd,
      restaurantId: resolved.restaurantId,
      restaurantName: resolved.restaurantName,
      cartSubtotal: snapshot.subtotal,
      cartTotalItemCount: snapshot.totalItemCount,
    },
    toolTrace: trace,
  };
}
