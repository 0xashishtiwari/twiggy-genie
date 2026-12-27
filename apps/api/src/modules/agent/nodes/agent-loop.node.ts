import type { RunnableConfig } from "@langchain/core/runnables";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { toolErrorMessage } from "../agent.errors";
import { AGENT_SYSTEM_PROMPT } from "../agent.prompts";
import type { AgentStateType } from "../agent.state";
import {
  runtimeFromConfig,
  type CartSnapshotFacts,
  type PendingClarificationFacts,
  type PendingPreviewFacts,
  type ToolCallRecord,
} from "../agent.types";
import {
  dishAllowed,
  safeWriter,
  toCartSnapshot,
  toolResultDetail,
  type MenuDishItem,
  type RecommendationDish,
  type RestaurantSearchItem,
} from "./tool-execution.node";
import { messageText } from "./understand-request.node";
import { canonicalCity } from "./validate-context.node";

/** Tool-calling rounds before the loop must conclude. */
const MAX_STEPS = 6;

interface PreviewToolResult {
  confirmationId: string;
  expiresAt: string;
  restaurant: { id: string; name: string };
  items: PendingPreviewFacts["items"][number][];
  subtotal: number;
  deliveryFee: number;
  total: number;
  requiresAdditionalConfirmation: boolean;
  deliveryAddress: string;
  estimatedDeliveryMinutes: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asCartSnapshot(result: unknown): CartSnapshotFacts | null {
  if (!isRecord(result) || !Array.isArray(result["items"])) return null;
  return toCartSnapshot(
    result as unknown as Parameters<typeof toCartSnapshot>[0],
  );
}

const LOOP_INSTRUCTIONS = [
  "You operate the user's real food-ordering backend through MCP tools. Discover what you need by calling tools step by step: search before fetching a menu, read a cart before changing it, list orders before tracking/cancelling when you do not have an order ID.",
  "Batch independent tool calls in the same turn (for example, several get_menu calls for different restaurants).",
  "Use ONLY ids returned by tools this turn or listed in the user facts below. Never invent restaurant ids, dish ids, order ids, prices or counts.",
  "Respect the user's diet, allergens, city and budget from the facts: pass matching filters (vegType / jainFriendly / excludeAllergens) to get_menu and simply do not add non-compliant dishes.",
  "A dish card is shown for every get_menu result automatically — do not list dishes one by one in your reply; state the count and highlight at most one dish by name and price.",
  "When the user references an earlier recommendation (\"the second one\", \"make it three\"), resolve it from the facts below and the current cart (read view_cart if unsure).",
  "\"My usual\" means the usual facts below when present; otherwise use list_orders to find the latest order at the most frequently ordered restaurant and re-add its items.",
  "Call preview_order only when the user asks to checkout/place the order and the cart is non-empty. If the user gave a delivery address or coordinates in this conversation, pass them as preview_order's deliveryAddress/latitude/longitude (they are saved to the profile); otherwise call it with no arguments and the saved profile or a derived city delivery point is used. After a preview this turn ends for the user's approval — you cannot place orders yourself.",
  "Store lasting preferences with update_preferences only when the user states one ('I'm vegetarian', 'remember: no peanuts'); per-request constraints are not saved.",
  "Ask vs Act — Act (call the real MCP tools now): the request names a clear dish, cuisine, restaurant, budget or action (e.g. \"spicy paneer under 300\", \"track my order\"), or the facts below resolve it.",
  "Ask (call ask_clarification alone instead of any MCP tool, never batched with other tools): the request is vague (\"kuch accha khilao\"), a referent is missing (\"add two\" when nothing was recommended or selected), or several restaurants/dishes match and the facts do not pick one. Ask exactly one short question, set missingField to the essential choice you need (dish, cuisine, restaurant, quantity…), and pass options only when they are real dish/restaurant names or choices from the facts/tool results — never invent options.",
  "If pendingClarification is present in the user facts, the user's latest message is their answer to that question (e.g. a short \"Paneer\" or \"the second one\"): combine it with the earlier context, act on it this turn, and do not re-ask the same question. If a tool errors, fix the arguments from real ids you have seen, or explain the problem briefly.",
  "Final reply: short and conversational, in the user's language (Hinglish included). Copy every number exactly from tool results.",
].join("\n");

export const ASK_CLARIFICATION_TOOL = "ask_clarification";

/**
 * Local (non-MCP) tool bound alongside the discovered MCP tools.
 * Calling it stops the loop immediately (see onToolResult below):
 * the backend saves the question as pendingClarification, emits
 * `clarification_required`, and calls no further tools this turn.
 * missingField is optional in the schema so a call that carries
 * only a question still stops the loop instead of erroring.
 */
export function createAskClarificationTool() {
  return tool(
    async (input: {
      question: string;
      missingField?: string;
      options?: string[];
    }) => JSON.stringify(input),
    {
      name: ASK_CLARIFICATION_TOOL,
      description:
        "Ask the user one clarifying question instead of guessing. Call this ALONE (never with other tools) only when the request is vague, a referent is missing, or multiple dishes/restaurants match and the facts do not resolve it. The turn ends immediately after this call.",
      schema: z.object({
        question: z.string().trim().min(1).max(500),
        missingField: z.string().trim().min(1).max(100).optional(),
        options: z
          .array(z.string().trim().min(1).max(100))
          .max(10)
          .optional(),
      }),
    },
  );
}

function parseClarification(
  args: Record<string, unknown>,
  result: unknown,
): PendingClarificationFacts | null {
  const source = isRecord(result) && result["question"] !== undefined ? result : args;
  const question =
    typeof source["question"] === "string" ? source["question"].trim() : "";
  if (question.length === 0) return null;
  const missingField =
    typeof source["missingField"] === "string" &&
    source["missingField"].trim().length > 0
      ? source["missingField"].trim().slice(0, 100)
      : undefined;
  const options = Array.isArray(source["options"])
    ? source["options"]
        .filter(
          (o): o is string => typeof o === "string" && o.trim().length > 0,
        )
        .map((o) => o.trim().slice(0, 100))
        .slice(0, 6)
    : [];
  return {
    question: question.slice(0, 500),
    ...(missingField !== undefined ? { missingField } : {}),
    ...(options.length > 0 ? { options } : {}),
  };
}

/**
 * Generic MCP tool loop (the LLM-driven path): the model receives
 * the discovered MCP tools and decides calls step by step, like a
 * direct MCP client. The backend keeps deterministic guardrails
 * around it: unknown/invented ids are blocked before execution,
 * get_menu results are re-filtered against the saved profile
 * before the model (or the UI) sees them, place_order is never
 * bound, and a successful preview_order stops the loop and hands
 * off to the approval interrupt. Outcomes/facts are derived from
 * the intercepted tool results so response validation still works.
 */
export async function agentLoopNode(
  state: AgentStateType,
  config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const { agentLlm, mcpTools } = runtimeFromConfig(config);
  const writer = safeWriter();
  const base: Partial<AgentStateType> = {
    currentTask: "agent_loop",
    // Cleared up front: resolving the previous question is the
    // default outcome of this turn (its text is injected into the
    // facts below first); only a fresh ask_clarification sets a new
    // pending clarification on the way out.
    pendingClarification: null,
    pendingClarificationDetail: null,
    intent: null,
    agentFinalText: null,
    toolTrace: [],
    effectiveAllergens: state.profileAllergens,
    effectiveCity: canonicalCity(state.profileCity),
  };

  if (state.contextError !== null) {
    return {
      ...base,
      errorMessage:
        "I couldn't load your profile, so I can't check your diet and allergen preferences. Please try again.",
      turnOutcome: "error",
    };
  }
  if (!agentLlm?.runToolLoop || !mcpTools) {
    return {
      ...base,
      errorMessage:
        "I couldn't connect to the ordering service. Please try again in a moment.",
      turnOutcome: "error",
    };
  }

  const guardState: AgentStateType = {
    ...state,
    effectiveAllergens: state.profileAllergens,
  };
  const knownRestaurantIds = new Set<string>(
    [state.selectedRestaurantId, state.cartSnapshot?.restaurantId].filter(
      (v): v is string => typeof v === "string",
    ),
  );
  const knownDishIds = new Set<string>([
    ...state.lastRecommendedDishIds,
    ...state.selectedDishIds,
    ...(state.cartSnapshot?.items.map((i) => i.dishId) ?? []),
    ...(state.usualFacts?.items.map((i) => i.dishId) ?? []),
  ]);
  const restaurantsById = new Map<
    string,
    { id: string; name: string; isAvailable?: boolean }
  >();
  const collectedDishes: RecommendationDish[] = [];
  const collectedDishIds = new Set<string>();
  // Mutable accumulator mutated from loop hooks (closure assignments
  // to plain `let`s would be narrowed away by TS control flow).
  const loopState = {
    cartSnapshot: state.cartSnapshot as CartSnapshotFacts | null,
    preview: null as PendingPreviewFacts | null,
    lastAddRecord: null as ToolCallRecord | null,
    trackResult: null as Record<string, unknown> | null,
    cancelResult: null as Record<string, unknown> | null,
    changedFields: [] as string[],
    menuSearchArg: null as string | null,
    menuRestaurantId: null as string | null,
    clarification: null as PendingClarificationFacts | null,
  };

  const restaurantNameFor = (restaurantId: string): string => {
    const found = restaurantsById.get(restaurantId)?.name;
    if (found) return found;
    if (
      loopState.cartSnapshot?.restaurantId === restaurantId &&
      loopState.cartSnapshot.restaurantName
    ) {
      return loopState.cartSnapshot.restaurantName;
    }
    if (
      state.selectedRestaurantId === restaurantId &&
      state.cartSnapshot?.restaurantName
    ) {
      return state.cartSnapshot.restaurantName;
    }
    return restaurantId;
  };

  const emitDishes = (): void => {
    if (collectedDishes.length === 0) return;
    writer?.({
      type: "recommendations",
      dishes: collectedDishes.slice(0, 6),
    });
  };

  const facts = {
    profile: {
      diet: state.profileDiet,
      allergens: state.profileAllergens,
      city: canonicalCity(state.profileCity),
    },
    cart: state.cartSnapshot
      ? {
          restaurantName: state.cartSnapshot.restaurantName,
          items: state.cartSnapshot.items.map((item) => ({
            dishId: item.dishId,
            dishName: item.dishName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        }
      : null,
    lastRecommendations: state.lastRecommendedDishes.map((dish, i) => ({
      ordinal: i + 1,
      dishId: dish.dishId,
      dishName: dish.dishName,
      restaurantName: dish.restaurantName,
      price: dish.price,
    })),
    selectedDishIds: state.selectedDishIds,
    // Previous turn's unanswered question: the latest user message
    // is the answer to it (possibly a short "Paneer" / "second one").
    pendingClarification:
      state.pendingClarificationDetail ??
      (state.pendingClarification !== null
        ? { question: state.pendingClarification }
        : null),
    lastOrderId: state.lastOrderId,
    usual: state.usualFacts
      ? {
          restaurantName: state.usualFacts.restaurantName,
          items: state.usualFacts.items.map((item) => ({
            dishId: item.dishId,
            dishName: item.dishName,
            quantity: item.quantity,
          })),
        }
      : null,
  };
  const systemPrompt = [
    AGENT_SYSTEM_PROMPT,
    "",
    LOOP_INSTRUCTIONS,
    "",
    `User facts: ${JSON.stringify(facts)}`,
  ].join("\n");

  const history = state.messages
    .slice(-10)
    .flatMap((message) => {
      const role =
        message.getType() === "human"
          ? ("user" as const)
          : message.getType() === "ai"
            ? ("assistant" as const)
            : null;
      if (role === null) return [];
      const text = messageText(message).trim();
      return text.length > 0 ? [{ role, text: text.slice(0, 500) }] : [];
    });

  // Approval-gated tools never reach the model, even as definitions.
  // The local ask_clarification tool is bound next to the MCP tools;
  // it is not an MCP call and never touches the backend ordering API.
  const llmTools = new Map(
    [...mcpTools.entries()].filter(
      ([key]) => key.replace(/^twiggy_/, "") !== "place_order",
    ),
  );
  llmTools.set(ASK_CLARIFICATION_TOOL, createAskClarificationTool());

  const loopResult = await agentLlm.runToolLoop(
    {
      systemPrompt,
      messages: history,
      tools: llmTools,
      maxSteps: MAX_STEPS,
      signal: (config as { signal?: AbortSignal } | undefined)?.signal,
    },
    {
      onToolStart: (name) => {
        if (name === ASK_CLARIFICATION_TOOL) return;
        writer?.({ type: "tool_start", tool: name });
      },
      validateCall: (name, args) => {
        if (name === "get_menu") {
          const restaurantId = args["restaurantId"];
          if (
            typeof restaurantId !== "string" ||
            !knownRestaurantIds.has(restaurantId)
          ) {
            return `Unknown restaurantId ${JSON.stringify(restaurantId)}. restaurantId must come from search_restaurants results this turn${
              knownRestaurantIds.size > 0
                ? ` (known: ${[...knownRestaurantIds].join(", ")})`
                : ""
            }. Call search_restaurants first if you have no id yet.`;
          }
        }
        if (name === "add_to_cart") {
          const dishId = args["dishId"];
          if (typeof dishId !== "string" || !knownDishIds.has(dishId)) {
            return `Unknown dishId ${JSON.stringify(dishId)}. dishId must come from get_menu or list_orders results this turn, the last recommendations, the cart, or the usual items in the user facts.`;
          }
        }
        return null;
      },
      transformResult: (name, args, result) => {
        if (name === ASK_CLARIFICATION_TOOL) {
          // Local tool: the structured MCP result is empty, so the
          // call args are the fact the loop records.
          const parsed = parseClarification(args, result);
          const fact = parsed ?? args;
          return { content: JSON.stringify(fact), result: fact };
        }
        if (
          name === "get_menu" &&
          isRecord(result) &&
          Array.isArray(result["items"])
        ) {
          const items = (result["items"] as MenuDishItem[]).filter((dish) =>
            dishAllowed(guardState, dish),
          );
          for (const dish of items) knownDishIds.add(dish.id);
          const filtered = { ...result, items };
          return { content: JSON.stringify(filtered), result: filtered };
        }
        if (
          name === "search_restaurants" &&
          isRecord(result) &&
          Array.isArray(result["items"])
        ) {
          for (const restaurant of result["items"] as {
            id: string;
            name: string;
            isAvailable?: boolean;
          }[]) {
            knownRestaurantIds.add(restaurant.id);
            restaurantsById.set(restaurant.id, restaurant);
          }
        }
        if (
          name === "list_orders" &&
          isRecord(result) &&
          Array.isArray(result["items"])
        ) {
          for (const order of result["items"] as {
            items?: { dishId: string }[];
          }[]) {
            for (const item of order.items ?? []) knownDishIds.add(item.dishId);
          }
        }
        return { content: JSON.stringify(result ?? null), result };
      },
      onToolResult: (record) => {
        if (record.name === ASK_CLARIFICATION_TOOL) {
          if (!record.ok) return false;
          const clarification = parseClarification(record.args, record.result);
          if (clarification === null) return false;
          loopState.clarification = clarification;
          writer?.({
            type: "clarification_required",
            question: clarification.question,
            ...(clarification.options !== undefined &&
            clarification.options.length > 0
              ? { options: clarification.options }
              : {}),
          });
          // Stop the loop now: no further (MCP) tool calls this turn.
          return true;
        }
        const detail = record.ok
          ? toolResultDetail(record.result)
          : record.error;
        writer?.({
          type: "tool_result",
          tool: record.name,
          ok: record.ok,
          durationMs: record.durationMs,
          ...(detail !== undefined && detail.length > 0
            ? { detail: detail.slice(0, 200) }
            : {}),
        });
        if (!record.ok) return false;

        switch (record.name) {
          case "get_menu": {
            const res = record.result as
              | { items?: MenuDishItem[]; restaurantId?: unknown }
              | undefined;
            const restaurantId =
              typeof record.args["restaurantId"] === "string"
                ? record.args["restaurantId"]
                : typeof res?.restaurantId === "string"
                  ? res.restaurantId
                  : "";
            loopState.menuRestaurantId = restaurantId;
            if (
              loopState.menuSearchArg === null &&
              typeof record.args["search"] === "string"
            ) {
              loopState.menuSearchArg = record.args["search"];
            }
            for (const dish of res?.items ?? []) {
              if (collectedDishIds.has(dish.id)) continue;
              collectedDishIds.add(dish.id);
              collectedDishes.push({
                dishId: dish.id,
                restaurantId,
                dishName: dish.name,
                restaurantName: restaurantNameFor(restaurantId),
                price: dish.price,
                vegType: dish.vegType,
                jainFriendly: dish.jainFriendly,
                spiceLevel: dish.spiceLevel,
                allergens: dish.allergens,
                prepMinutes: dish.prepMinutes,
                rating: dish.rating,
                available:
                  restaurantsById.get(restaurantId)?.isAvailable ?? true,
              });
            }
            if (restaurantsById.has(restaurantId)) emitDishes();
            break;
          }
          case "add_to_cart":
            loopState.lastAddRecord = record;
            loopState.cartSnapshot =
              asCartSnapshot(record.result) ?? loopState.cartSnapshot;
            break;
          case "view_cart":
            loopState.cartSnapshot =
              asCartSnapshot(record.result) ?? loopState.cartSnapshot;
            break;
          case "preview_order": {
            const p = record.result as PreviewToolResult;
            const preview: PendingPreviewFacts = {
              confirmationId: p.confirmationId,
              expiresAt: p.expiresAt,
              restaurantId: p.restaurant.id,
              restaurantName: p.restaurant.name,
              items: p.items,
              subtotal: p.subtotal,
              deliveryFee: p.deliveryFee,
              total: p.total,
              requiresAdditionalConfirmation: p.requiresAdditionalConfirmation,
              deliveryAddress: p.deliveryAddress,
              estimatedDeliveryMinutes: p.estimatedDeliveryMinutes,
            };
            loopState.preview = preview;
            writer?.({
              type: "checkout_preview",
              total: preview.total,
              subtotal: preview.subtotal,
              deliveryFee: preview.deliveryFee,
              requiresAdditionalConfirmation:
                preview.requiresAdditionalConfirmation,
              expiresAt: preview.expiresAt,
            });
            return true;
          }
          case "track_order":
            loopState.trackResult = isRecord(record.result)
              ? record.result
              : null;
            break;
          case "cancel_order":
            loopState.cancelResult = isRecord(record.result)
              ? record.result
              : null;
            break;
          case "update_preferences": {
            const fields = isRecord(record.result)
              ? record.result["updatedFields"]
              : undefined;
            if (Array.isArray(fields)) {
              loopState.changedFields = fields.filter(
                (f): f is string => typeof f === "string",
              );
            }
            break;
          }
          default:
            break;
        }
        return false;
      },
    },
  );

  const trace = (loopResult?.calls ?? []).map((call) => ({
    tool: call.name,
    ok: call.ok,
    durationMs: call.durationMs,
  }));

  if (loopResult === null) {
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      errorMessage:
        "I couldn't reach the assistant model right now. Please try again in a moment.",
      turnOutcome: "error",
      toolTrace: trace,
    };
  }

  const finalText = loopResult.text;

  const capturedClarification = loopState.clarification;
  if (capturedClarification !== null) {
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      pendingClarification: capturedClarification.question,
      pendingClarificationDetail: capturedClarification,
      turnOutcome: "clarification",
      turnFacts: {
        question: capturedClarification.question,
        ...(capturedClarification.missingField !== undefined
          ? { missingField: capturedClarification.missingField }
          : {}),
        ...(capturedClarification.options !== undefined
          ? { options: capturedClarification.options }
          : {}),
      },
      toolTrace: trace,
    };
  }

  const capturedPreview = loopState.preview;
  if (capturedPreview !== null) {
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      pendingConfirmationId: capturedPreview.confirmationId,
      pendingPreview: capturedPreview,
      approvalStatus: "awaiting",
      turnOutcome: "preview_ready",
      toolTrace: trace,
    };
  }

  const okCalls = loopResult.calls.filter((call) => call.ok);
  if (loopResult.calls.length > 0 && okCalls.length === 0) {
    const firstError = loopResult.calls.find((call) => call.error)?.error;
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      errorMessage: firstError
        ? toolErrorMessage(new Error(firstError))
        : "That action could not be completed. Please try again.",
      turnOutcome: "error",
      toolTrace: trace,
    };
  }

  const addRecord = loopState.lastAddRecord;
  const snapAfterAdd = loopState.cartSnapshot;
  if (addRecord !== null && snapAfterAdd !== null) {
    const wantedDishId = addRecord.args["dishId"];
    const addedItem =
      typeof wantedDishId === "string"
        ? snapAfterAdd.items.find((item) => item.dishId === wantedDishId)
        : undefined;
    return {
      ...base,
      cartSnapshot: snapAfterAdd,
      selectedRestaurantId: snapAfterAdd.restaurantId,
      selectedDishIds: snapAfterAdd.items.map((item) => item.dishId),
      agentFinalText: finalText,
      turnOutcome: "dish_added",
      turnFacts: {
        dishName: addedItem?.dishName ?? "That dish",
        quantityAdded:
          typeof addRecord.args["quantity"] === "number"
            ? addRecord.args["quantity"]
            : 1,
        dishPrice: addedItem?.unitPrice ?? null,
        cartSubtotal: snapAfterAdd.subtotal,
        restaurantName: snapAfterAdd.restaurantName,
      },
      toolTrace: trace,
    };
  }

  const cancelRes = loopState.cancelResult;
  if (cancelRes !== null) {
    const status =
      typeof cancelRes["status"] === "string" ? cancelRes["status"] : "";
    const orderId =
      typeof cancelRes["id"] === "string"
        ? cancelRes["id"]
        : typeof cancelRes["orderId"] === "string"
          ? cancelRes["orderId"]
          : null;
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      lastOrderId: orderId,
      agentFinalText: finalText,
      turnOutcome: status === "CANCELLED" ? "order_cancelled" : "order_tracked",
      turnFacts: { orderId: orderId ?? "", status },
      toolTrace: trace,
    };
  }

  const trackRes = loopState.trackResult;
  if (trackRes !== null) {
    const restaurant = isRecord(trackRes["restaurant"])
      ? trackRes["restaurant"]
      : null;
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      lastOrderId:
        typeof trackRes["orderId"] === "string"
          ? trackRes["orderId"]
          : state.lastOrderId,
      agentFinalText: finalText,
      turnOutcome: "order_tracked",
      turnFacts: {
        orderId:
          typeof trackRes["orderId"] === "string" ? trackRes["orderId"] : "",
        status:
          typeof trackRes["status"] === "string"
            ? trackRes["status"]
            : "unknown",
        estimatedDeliveryAt:
          typeof trackRes["estimatedDeliveryAt"] === "string"
            ? trackRes["estimatedDeliveryAt"]
            : null,
        total: typeof trackRes["total"] === "number" ? trackRes["total"] : null,
        restaurantName:
          restaurant !== null && typeof restaurant["name"] === "string"
            ? restaurant["name"]
            : null,
        cancellable: trackRes["cancellable"] === true,
      },
      toolTrace: trace,
    };
  }

  if (collectedDishes.length > 0) {
    emitDishes();
    const top = collectedDishes.slice(0, 6);
    const searched = okCalls.some(
      (call) => call.name === "search_restaurants",
    );
    const menuRestaurantId = loopState.menuRestaurantId;
    const restaurantName =
      menuRestaurantId !== null ? restaurantNameFor(menuRestaurantId) : null;
    const isMenuLookup = !searched && restaurantName !== null;
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      ...(menuRestaurantId !== null
        ? { selectedRestaurantId: menuRestaurantId }
        : {}),
      lastRecommendedDishIds: top.map((dish) => dish.dishId),
      lastRecommendedDishes: top.map((dish) => ({
        dishId: dish.dishId,
        dishName: dish.dishName,
        restaurantName: dish.restaurantName,
        price: dish.price,
      })),
      lastDishQuery: loopState.menuSearchArg ?? state.lastDishQuery,
      agentFinalText: finalText,
      turnOutcome: isMenuLookup ? "menu_found" : "dishes_found",
      turnFacts: isMenuLookup
        ? {
            restaurantName,
            count: collectedDishes.length,
            query: loopState.menuSearchArg ?? "menu dishes",
            dishes: top,
          }
        : {
            query: loopState.menuSearchArg,
            count: collectedDishes.length,
            restaurantCount: new Set(top.map((d) => d.restaurantId)).size,
            highlight: top[0]
              ? {
                  dishName: top[0].dishName,
                  restaurantName: top[0].restaurantName,
                  price: top[0].price,
                  rating: top[0].rating,
                }
              : null,
            dishes: top,
          },
      toolTrace: trace,
    };
  }

  const searchCall = [...okCalls]
    .reverse()
    .find((call) => call.name === "search_restaurants");
  if (
    searchCall !== undefined &&
    isRecord(searchCall.result) &&
    Array.isArray(searchCall.result["items"])
  ) {
    const restaurants = (
      searchCall.result["items"] as RestaurantSearchItem[]
    )
      .slice(0, 10)
      .map((r) => ({
        restaurantId: r.id,
        restaurantName: r.name,
        city: r.city,
        cuisine: r.cuisine,
        rating: r.rating,
        isAvailable: r.isAvailable,
      }));
    if (restaurants.length > 0) {
      writer?.({ type: "recommendations", restaurants });
    }
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      agentFinalText: finalText,
      turnOutcome: restaurants.length > 0 ? "restaurants_found" : "no_results",
      turnFacts: { restaurants },
      toolTrace: trace,
    };
  }

  if (loopState.changedFields.length > 0) {
    return {
      ...base,
      cartSnapshot: loopState.cartSnapshot,
      agentFinalText: finalText,
      turnOutcome: "preference_updated",
      turnFacts: { changedFields: loopState.changedFields },
      toolTrace: trace,
    };
  }

  const snapAfterView = loopState.cartSnapshot;
  if (
    snapAfterView !== null &&
    okCalls.some((call) => call.name === "view_cart")
  ) {
    return {
      ...base,
      cartSnapshot: snapAfterView,
      selectedRestaurantId: snapAfterView.restaurantId,
      selectedDishIds: snapAfterView.items.map((item) => item.dishId),
      agentFinalText: finalText,
      turnOutcome: "cart_viewed",
      turnFacts: { cart: snapAfterView },
      toolTrace: trace,
    };
  }

  return {
    ...base,
    cartSnapshot: loopState.cartSnapshot,
    agentFinalText: finalText,
    turnOutcome: "general",
    toolTrace: trace,
  };
}
