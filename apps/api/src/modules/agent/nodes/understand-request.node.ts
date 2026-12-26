import type { BaseMessage } from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { AgentStateType } from "../agent.state";
import {
  intentExtractionSchema,
  runtimeFromConfig,
  type GeneralKind,
  type IntentExtraction,
} from "../agent.types";

export function messageText(message: BaseMessage): string {
  const content: unknown = message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((block) => {
        if (
          block !== null &&
          typeof block === "object" &&
          "text" in block &&
          typeof (block as { text: unknown }).text === "string"
        ) {
          return (block as { text: string }).text;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function lastHumanMessage(state: AgentStateType): string {
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    const message = state.messages[i]!;
    if (message.getType() === "human") {
      return messageText(message);
    }
  }
  return "";
}

function historyLines(state: AgentStateType): string[] {
  return state.messages.slice(-8).map((message) => {
    const role =
      message.getType() === "human"
        ? "user"
        : message.getType() === "ai"
          ? "assistant"
          : "system";
    return `${role}: ${messageText(message).slice(0, 500)}`;
  });
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  paanch: 5,
};

const ORDINAL_WORDS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  pehla: 1,
  dusra: 2,
  teesra: 3,
};

const DISH_PHRASES = [
  "paneer butter masala",
  "mysore masala dosa",
  "kadai paneer",
  "shahi paneer",
  "paneer tikka",
  "paneer bhurji",
  "chilli paneer",
  "masala dosa",
  "paneer biryani",
  "chicken biryani",
  "egg fried rice",
  "prawn curry",
  "fried rice",
] as const;

const FOOD_WORDS = [
  "paneer",
  "biryani",
  "dosa",
  "pizza",
  "burger",
  "momos",
  "noodles",
  "pasta",
  "curry",
  "rice",
  "paratha",
  "sandwich",
  "salad",
  "soup",
  "dessert",
  "pav bhaji",
  "chole",
  "idli",
  "vada",
  "samosa",
  "thali",
  "kebab",
  "roll",
  "breakfast",
  "healthy",
  "sweet",
] as const;

const KNOWN_ALLERGENS = [
  "peanut",
  "tree_nut",
  "dairy",
  "gluten",
  "soy",
  "egg",
  "shellfish",
  "onion",
  "garlic",
] as const;

const KNOWN_CITIES: Record<string, string> = {
  bengaluru: "Bengaluru",
  bangalore: "Bengaluru",
  mumbai: "Mumbai",
  delhi: "Delhi",
  hyderabad: "Hyderabad",
  chennai: "Chennai",
  pune: "Pune",
};

const KNOWN_CUISINES: Record<string, string> = {
  chinese: "Chinese",
  italian: "Italian",
  mexican: "Mexican",
  thai: "Thai",
  "south indian": "South Indian",
  "north indian": "North Indian",
};

const DIET_WORDS: Record<string, IntentExtraction["diet"]> = {
  vegetarian: "veg",
  veg: "veg",
  jain: "jain",
  eggetarian: "eggetarian",
  nonveg: "nonveg",
  "non-veg": "nonveg",
  nonvegetarian: "nonveg",
};

/**
 * Deterministic fallback extraction used when no LLM is configured
 * or structured extraction fails. Understands basic English and
 * Hinglish phrases, including conversational intents (greetings,
 * identity, thanks) that must never be forced into food search.
 * Same schema as the LLM path.
 */
export function heuristicExtract(
  message: string,
  hasReferent: boolean,
): IntentExtraction {
  const lower = message.toLowerCase().trim();

  let quantity: number | undefined;
  const digitMatch = /\b(\d{1,2})\b/.exec(lower);
  if (digitMatch?.[1]) {
    quantity = Number(digitMatch[1]);
  } else {
    for (const [word, value] of Object.entries(NUMBER_WORDS)) {
      if (new RegExp(`\\b${word}\\b`).test(lower)) {
        quantity = value;
        break;
      }
    }
  }

  let ordinal: number | undefined;
  for (const [word, value] of Object.entries(ORDINAL_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(lower)) {
      ordinal = value;
      break;
    }
  }

  const dishSearch =
    DISH_PHRASES.find((phrase) => lower.includes(phrase)) ??
    FOOD_WORDS.find((word) => lower.includes(word)) ??
    undefined;

  let spicePreference: IntentExtraction["spicePreference"];
  if (/kam spicy|less spicy|thoda kam|mild|halka/.test(lower)) {
    spicePreference = "mild";
  } else if (/spicy|teekha|masaledar|chatpata/.test(lower)) {
    spicePreference = "hot";
  }

  const priceMatch =
    /(?:under|below|less than|₹|rs\.?|rupees)\s*(\d{2,6})/.exec(lower) ??
    /(\d{2,6})\s*(?:rs|rupees|rupay)/.exec(lower);
  const etaMatch = /(\d{1,4})\s*(?:min|minutes?)/.exec(lower);

  const allergensToAvoid = KNOWN_ALLERGENS.filter((allergen) => {
    if (
      new RegExp(
        `\\b(no|without|avoid|don'?t eat|dont eat|not)\\s+${allergen}s?\\b`,
      ).test(lower)
    ) {
      return true;
    }
    if (/\ballerg/.test(lower) && lower.includes(allergen)) return true;
    return false;
  });

  const cityEntry = Object.entries(KNOWN_CITIES).find(([key]) =>
    lower.includes(key),
  );
  const cuisineEntry = Object.entries(KNOWN_CUISINES).find(([key]) =>
    lower.includes(key),
  );

  const dietEntry = Object.entries(DIET_WORDS).find(([key]) =>
    new RegExp(`\\b${key}\\b`).test(lower),
  );

  const referentWords =
    /\b(make it|uska|usi|wahi|same|aur|more|quantity)\b/.test(lower) &&
    hasReferent;

  const intent = (
    action: IntentExtraction["action"],
    extra: Partial<IntentExtraction> = {},
  ): IntentExtraction => ({
    action,
    ...(cityEntry ? { city: cityEntry[1] } : {}),
    ...(cuisineEntry ? { cuisine: cuisineEntry[1] } : {}),
    ...(dishSearch !== undefined ? { dishSearch } : {}),
    ...(quantity !== undefined ? { quantity } : {}),
    ...(priceMatch?.[1] ? { maxPricePerItem: Number(priceMatch[1]) } : {}),
    ...(spicePreference !== undefined ? { spicePreference } : {}),
    ...(etaMatch?.[1] ? { etaMinutes: Number(etaMatch[1]) } : {}),
    ...(allergensToAvoid.length > 0 ? { allergensToAvoid } : {}),
    ...(ordinal !== undefined ? { ordinal } : {}),
    ...extra,
  });

  // Conversational intents first — these must never become food
  // clarification questions.
  if (/who are you|your name|tum kaun|aap kaun|what are you/.test(lower)) {
    return intent("ASSISTANT_IDENTITY", { generalKind: "identity" });
  }
  if (
    /thank|shukriya|dhanyavad|great|awesome/.test(lower) &&
    lower.length < 60
  ) {
    return intent("GENERAL_CONVERSATION", { generalKind: "thanks" });
  }
  if (
    /^(hi+|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(lower)
  ) {
    return intent("GENERAL_CONVERSATION", { generalKind: "greeting" });
  }
  if (/what can you do|help me|help\b.*order|how.*work/.test(lower)) {
    return intent("GENERAL_CONVERSATION", { generalKind: "help" });
  }

  // Preference statements ("I'm vegetarian", "no peanuts anymore").
  const preferenceSignals =
    /\bi'?m (veg|jain|eggetarian|nonveg|non-veg|vegetarian)\b|i am (veg|jain)/.test(
      lower,
    ) ||
    /\bmy (diet|budget|allerg)/.test(lower) ||
    /\bno longer\b/.test(lower);
  if (preferenceSignals && dishSearch === undefined && quantity === undefined) {
    return intent("PREFERENCE_UPDATE", {
      ...(dietEntry ? { diet: dietEntry[1] } : {}),
      ...(priceMatch?.[1] ? { budget: Number(priceMatch[1]) } : {}),
    });
  }

  // Jain food requests are discovery with a Jain constraint, even
  // when the stored profile diet is not Jain.
  if (
    /\bjain\b/.test(lower) &&
    /\b(food|khana|lunch|dinner|breakfast|order)\b/.test(lower)
  ) {
    return intent("FOOD_DISCOVERY", { jainOnly: true });
  }

  const namedMatch = /from\s+([A-Z][\w ]+?)(?:,|\s+whatever\b|$)/.exec(message);
  const namedRestaurant =
    namedMatch?.[1]?.trim().includes(" ") === true
      ? namedMatch[1].trim()
      : undefined;

  // Preference memory: "my usual", "your usual from Meghana's?",
  // "repeat my last order" — resolved from past orders by the backend.
  if (
    /\b(my usual|the usual|usual order|repeat (my|the) (last )?order|same as (last|before|yesterday)|like what i ordered|order (it|that) again|mera usual|wahi wala order)\b/.test(
      lower,
    ) ||
    /\busual from\b/.test(lower)
  ) {
    const fromMatch = /usual from\s+([A-Za-z][\w' ]+?)(?:\?|$|,)/.exec(message);
    const usualRestaurant = fromMatch?.[1]?.trim().replace(/\?+$/, "");
    return intent("USUAL_ORDER", {
      ...(usualRestaurant ? { restaurantName: usualRestaurant } : {}),
    });
  }

  if (/track|kahan hai|where.*order|order.*status|status.*order/.test(lower)) {
    return intent("ORDER_TRACKING");
  }
  if (/cancel|rath kar|mat bhejo|cancel kar/.test(lower)) {
    return intent("ORDER_CANCELLATION");
  }
  if (
    /checkout|place.*order|confirm.*order|order kar do|final kar/.test(lower)
  ) {
    return intent("ORDER_PREVIEW");
  }
  if (/\bmenu\b/.test(lower)) {
    return intent("MENU_LOOKUP", {
      ...(namedRestaurant !== undefined
        ? { restaurantName: namedRestaurant }
        : {}),
    });
  }
  if (namedRestaurant !== undefined) {
    return intent("MENU_LOOKUP", { restaurantName: namedRestaurant });
  }
  if (
    /\bcart\b/.test(lower) &&
    dishSearch === undefined &&
    quantity === undefined &&
    ordinal === undefined
  ) {
    return intent("CART_VIEW");
  }
  if (/\b(remove|delete|clear cart|empty cart)\b/.test(lower)) {
    return intent("CART_MODIFICATION", {
      cartOperation: /\bclear|empty cart\b/.test(lower) ? "clear" : "remove",
    });
  }
  if (ordinal !== undefined || referentWords) {
    return intent("CART_MODIFICATION", {
      ...(quantity !== undefined
        ? {
            quantity,
            quantityMode: referentWords ? ("total" as const) : undefined,
          }
        : {}),
    });
  }
  if (/\b(add|include|put)\b/.test(lower) && dishSearch !== undefined) {
    return intent("CART_MODIFICATION");
  }
  if (/cheaper|lower price|less expensive/.test(lower) && hasReferent) {
    return intent("FOOD_DISCOVERY");
  }
  if (dishSearch !== undefined) {
    return intent("FOOD_DISCOVERY", {
      ...(quantity !== undefined ? { quantity } : {}),
    });
  }
  if (cuisineEntry !== undefined) {
    // A cuisine named inside a food request is dish discovery; only
    // asking about places themselves is restaurant discovery.
    if (
      /\b(food|khana|lunch|dinner|breakfast|hungry|order|spicy)\b/.test(lower)
    ) {
      return intent("FOOD_DISCOVERY");
    }
    return intent("RESTAURANT_DISCOVERY");
  }
  if (
    spicePreference !== undefined ||
    priceMatch !== null ||
    etaMatch !== null
  ) {
    return intent("FOOD_DISCOVERY");
  }

  // "I'm hungry" / "bhook lagi hai" with no dish named: broad
  // discovery against the saved profile, not a clarification.
  if (
    /\b(hungry|bhook lagi|bhook lag|kuch khana hai|khana chahiye)\b/.test(lower)
  ) {
    return intent("FOOD_DISCOVERY");
  }

  const generalKind: GeneralKind = "other";
  return intent("GENERAL_CONVERSATION", { generalKind });
}

/**
 * Resolves discovery follow-ups ("show cheaper ones", "show more")
 * against the previous discovery in state. Deterministic: inherits
 * the last dish query, excludes already-shown dishes for "more",
 * and caps price below the cheapest shown dish for "cheaper".
 * No-op without a previous discovery to refine.
 */
function refineFollowUp(
  extraction: IntentExtraction,
  message: string,
  state: AgentStateType,
): IntentExtraction {
  const lower = message.toLowerCase();
  const isCheaper =
    /cheaper|lower price|less expensive|aur sasta|kam price/.test(lower);
  const isMore =
    /show more|more options|aur dikhao|anything else|more please/.test(lower);
  if (!isCheaper && !isMore) return extraction;
  if (
    extraction.action !== "FOOD_DISCOVERY" &&
    extraction.action !== "GENERAL_CONVERSATION"
  ) {
    return extraction;
  }
  if (state.lastRecommendedDishIds.length === 0 && !state.lastDishQuery) {
    return extraction;
  }

  const refined: IntentExtraction = {
    ...extraction,
    action: "FOOD_DISCOVERY",
  };
  if (refined.dishSearch === undefined && state.lastDishQuery !== null) {
    refined.dishSearch = state.lastDishQuery;
  }
  if (isMore && state.lastRecommendedDishIds.length > 0) {
    refined.excludeDishIds = [...state.lastRecommendedDishIds];
  }
  if (isCheaper && refined.maxPricePerItem === undefined) {
    const prices = state.lastRecommendedDishes.map((d) => d.price);
    if (prices.length > 0) {
      refined.maxPricePerItem = Math.max(0, Math.min(...prices) - 1);
    } else if (state.lastMaxPricePerItem !== null) {
      refined.maxPricePerItem = state.lastMaxPricePerItem;
    }
  }
  return refined;
}

/**
 * Understands the latest user message: LLM structured extraction
 * when configured, heuristic fallback otherwise. The result is
 * validated by validate-context against the user's profile before
 * anything executes.
 */
export async function understandRequestNode(
  state: AgentStateType,
  config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const { agentLlm } = runtimeFromConfig(config);
  const message = lastHumanMessage(state);
  const stateFacts = {
    selectedRestaurantId: state.selectedRestaurantId,
    selectedDishIds: state.selectedDishIds,
    lastRecommendedDishIds: state.lastRecommendedDishIds,
    cartItems: state.cartSnapshot?.items ?? [],
    lastOrderId: state.lastOrderId,
    pendingClarification: state.pendingClarification,
    profile: {
      diet: state.profileDiet,
      allergens: state.profileAllergens,
      city: state.profileCity,
    },
    lastRecommendations: state.lastRecommendedDishes.map((dish, i) => ({
      ordinal: i + 1,
      dishId: dish.dishId,
      dishName: dish.dishName,
      restaurantName: dish.restaurantName,
      price: dish.price,
    })),
    lastDishQuery: state.lastDishQuery,
    lastMaxPricePerItem: state.lastMaxPricePerItem,
    usual: state.usualFacts
      ? {
          restaurantName: state.usualFacts.restaurantName,
          items: state.usualFacts.items.map((item) => item.dishName),
        }
      : null,
  };
  const hasReferent =
    state.selectedDishIds.length > 0 ||
    state.lastRecommendedDishIds.length > 0 ||
    (state.cartSnapshot?.items.length ?? 0) > 0;

  let extraction: IntentExtraction | null = null;
  if (agentLlm) {
    try {
      const raw = await agentLlm.extractIntent({
        history: historyLines(state),
        message,
        stateFactsJson: JSON.stringify(stateFacts),
      });
      if (raw !== null) {
        const parsed = intentExtractionSchema.safeParse(raw);
        extraction = parsed.success ? parsed.data : null;
      }
    } catch {
      extraction = null;
    }
  }
  if (extraction === null) {
    extraction = heuristicExtract(message, hasReferent);
  }

  // Deterministic follow-up refinement against conversation state:
  // "cheaper ones" / "show more" refine the previous discovery
  // (inheriting its query, excluding already-shown dishes, capping
  // below the cheapest shown price) instead of restarting search.
  extraction = refineFollowUp(extraction, message, state);
  if (process.env["AGENT_DEBUG"] === "1") {
    console.log(
      "[debug-intent]",
      JSON.stringify({ message, extraction, hasReferent }),
    );
  }

  return {
    intent: extraction,
    currentTask: extraction.action,
    pendingClarification: null,
    errorMessage: null,
    turnOutcome: null,
    turnFacts: {},
    toolTrace: [],
  };
}
