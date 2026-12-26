import type { RunnableConfig } from "@langchain/core/runnables";
import type { IntentExtraction, UsualFacts } from "../agent.types";
import { loadUsualFacts } from "../services/usual.service";
import type { AgentStateType } from "../agent.state";
import { messageText } from "./understand-request.node";

const CITY_ALIASES: Record<string, string> = {
  bangalore: "Bengaluru",
  banglore: "Bengaluru",
  bengaluru: "Bengaluru",
  bombay: "Mumbai",
  mumbai: "Mumbai",
  delhi: "Delhi",
  "new delhi": "Delhi",
  madras: "Chennai",
  chennai: "Chennai",
  poona: "Pune",
  pune: "Pune",
  hyderabad: "Hyderabad",
  secunderabad: "Hyderabad",
};

/**
 * Canonicalizes user/profile city spellings to dataset city names.
 * Without this, "Bangalore"/"Banglore" silently matches zero
 * restaurants (the catalogue uses "Bengaluru") and discovery
 * returns no results despite valid dishes existing.
 */
export function canonicalCity(city: string | null | undefined): string | null {
  if (!city || !city.trim()) return null;
  const key = city.trim().toLowerCase();
  return CITY_ALIASES[key] ?? city.trim();
}

function lastUserText(state: AgentStateType): string {
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    const message = state.messages[i]!;
    if (message.getType() === "human") return messageText(message);
  }
  return "";
}

/**
 * Deterministic policy node: validates the proposed intent against
 * trusted backend state loaded by the context loader. The profile
 * is the source of truth for diet, allergens and city: user-stated
 * avoid-allergens are unioned in, never replacing the profile list.
 * The LLM cannot override these rules, and any dishId it proposes
 * that is not a real id from conversation state is dropped.
 *
 * Clarification is reserved for genuinely missing essentials on
 * food/cart/order actions. Conversational intents (greetings,
 * identity, thanks, capabilities) never become food questions.
 */
export async function validateContextNode(
  state: AgentStateType,
  _config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  if (state.contextError !== null) {
    return {
      errorMessage:
        "I couldn't load your profile, so I can't check your diet and allergen preferences. Please try again.",
      turnOutcome: "error",
      pendingClarification: null,
    };
  }

  const intent = state.intent;
  const effectiveAllergens = [
    ...new Set(
      [...state.profileAllergens, ...(intent?.allergensToAvoid ?? [])].map(
        (a) => a.toLowerCase(),
      ),
    ),
  ];
  const effectiveCity = canonicalCity(intent?.city ?? state.profileCity);

  // Some extractions place an explicit per-request cap in `budget`
  // instead of `maxPricePerItem`; treat it as the per-item cap for
  // discovery/cart intents so the stated budget is honoured.
  const patchedIntent =
    intent !== null &&
    intent.maxPricePerItem === undefined &&
    intent.budget !== undefined &&
    (intent.action === "FOOD_DISCOVERY" ||
      intent.action === "CART_MODIFICATION" ||
      intent.action === "MENU_LOOKUP")
      ? { ...intent, maxPricePerItem: intent.budget }
      : null;

  let pendingClarification: string | null = null;
  const action = intent?.action;

  if (intent === null) {
    pendingClarification =
      "What would you like to eat? Tell me a dish or cuisine, and your city, budget or allergens to avoid if you have any.";
  } else if (intent.unclear === true) {
    pendingClarification =
      "What would you like to eat? Tell me a dish or cuisine, and your city, budget or allergens to avoid if you have any.";
  } else if (
    action === "MENU_LOOKUP" &&
    intent.restaurantId === undefined &&
    intent.restaurantName === undefined &&
    state.selectedRestaurantId === null &&
    state.cartSnapshot?.restaurantId == null
  ) {
    pendingClarification =
      "Which restaurant's menu would you like to see? Name one and I'll open it.";
  } else if (
    action === "CART_MODIFICATION" &&
    intent.ordinal !== undefined &&
    state.lastRecommendedDishIds.length === 0 &&
    intent.dishId === undefined
  ) {
    pendingClarification =
      "Which dish do you mean? I haven't recommended anything yet — ask me for a dish first, then tell me which number to add.";
  } else if (
    action === "GENERAL_CONVERSATION" &&
    /\b(add|make it|quantity)\b[^.]{0,24}\b(one|two|three|four|five|ek|do|teen|\d+)\b/.test(
      lastUserText(state).toLowerCase(),
    ) &&
    state.selectedDishIds.length === 0 &&
    state.lastRecommendedDishIds.length === 0 &&
    (state.cartSnapshot?.items.length ?? 0) === 0
  ) {
    // "Add two" with nothing to refer to: a quantity with no dish.
    pendingClarification =
      'Which dish would you like to add? Tell me a dish name (for example, "add two masala dosa") and I\'ll add it.';
  } else if (
    action === "CART_MODIFICATION" &&
    intent.quantityMode === "total" &&
    state.selectedDishIds.length === 0 &&
    (state.cartSnapshot?.items.length ?? 0) === 0 &&
    intent.dishId === undefined &&
    intent.dishSearch === undefined &&
    intent.ordinal === undefined
  ) {
    pendingClarification =
      "Which dish would you like more of? I don't have a dish selected in this conversation yet.";
  }

  // Hallucinated-id guard: a dishId is only trusted when it came
  // from conversation state (shown recommendations, cart, selection).
  let effectiveIntent: IntentExtraction | null = patchedIntent;
  if (intent?.dishId !== undefined) {
    const knownDishIds = new Set<string>([
      ...state.lastRecommendedDishIds,
      ...state.selectedDishIds,
      ...state.lastRecommendedDishes.map((d) => d.dishId),
      ...(state.cartSnapshot?.items.map((i) => i.dishId) ?? []),
    ]);
    if (!knownDishIds.has(intent.dishId)) {
      effectiveIntent = { ...(effectiveIntent ?? intent), dishId: undefined };
    }
  }

  // Preference memory: the context loader already loaded the default
  // usual; a named restaurant ("usual from X") reloads for that place.
  let usualFacts: UsualFacts | null = state.usualFacts;
  if (
    action === "USUAL_ORDER" &&
    intent?.restaurantName !== undefined &&
    intent.restaurantName.trim().length > 0
  ) {
    try {
      usualFacts = await loadUsualFacts(state.userId, intent.restaurantName);
    } catch {
      usualFacts = null;
    }
  }

  return {
    effectiveAllergens,
    effectiveCity,
    pendingClarification,
    usualFacts,
    turnOutcome: pendingClarification !== null ? "clarification" : null,
    ...(effectiveIntent !== null ? { intent: effectiveIntent } : {}),
  };
}
