import type { BaseMessage } from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { AgentStateType } from "../agent.state";
import {
  intentExtractionSchema,
  runtimeFromConfig,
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
] as const;

const KNOWN_ALLERGENS = [
  "peanut",
  "tree_nut",
  "dairy",
  "gluten",
  "soy",
  "egg",
  "shellfish",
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

/**
 * Deterministic fallback extraction used when no LLM is configured
 * or structured extraction fails. Understands basic English and
 * Hinglish food-ordering phrases; same schema as the LLM path.
 */
export function heuristicExtract(
  message: string,
  hasReferent: boolean,
): IntentExtraction {
  const lower = message.toLowerCase();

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

  const dishSearch =
    FOOD_WORDS.find((word) => lower.includes(word)) ?? undefined;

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
    if (new RegExp(`\\b(no|without)\\s+${allergen}`).test(lower)) return true;
    if (/\ballerg/.test(lower) && lower.includes(allergen)) return true;
    return false;
  });

  const cityEntry = Object.entries(KNOWN_CITIES).find(([key]) =>
    lower.includes(key),
  );
  const cuisineEntry = Object.entries(KNOWN_CUISINES).find(([key]) =>
    lower.includes(key),
  );

  const referentWords =
    /\b(make it|uska|usi|wahi|same|aur|more|quantity)\b/.test(lower) &&
    hasReferent;

  let action: IntentExtraction["action"];
  if (/track|kahan hai|where.*order|order.*status|status.*order/.test(lower)) {
    action = "track_order";
  } else if (/cancel|rath kar|mat bhejo|cancel kar/.test(lower)) {
    action = "cancel_order";
  } else if (
    /checkout|place.*order|confirm.*order|order kar do|final kar/.test(lower)
  ) {
    action = "checkout";
  } else if (
    /\bcart\b/.test(lower) &&
    dishSearch === undefined &&
    quantity === undefined
  ) {
    action = "view_cart";
  } else if (dishSearch !== undefined || referentWords) {
    action = "add_to_cart";
  } else if (cuisineEntry !== undefined || spicePreference !== undefined) {
    action = "find_dish";
  } else {
    action = "chat";
  }

  const unclear =
    action === "chat" ||
    (action === "add_to_cart" &&
      dishSearch === undefined &&
      !referentWords &&
      quantity === undefined);

  return {
    action,
    ...(cityEntry ? { city: cityEntry[1] } : {}),
    ...(cuisineEntry ? { cuisine: cuisineEntry[1] } : {}),
    ...(dishSearch !== undefined ? { dishSearch } : {}),
    ...(quantity !== undefined
      ? {
          quantity,
          quantityMode: referentWords ? ("total" as const) : undefined,
        }
      : {}),
    ...(priceMatch?.[1] ? { maxPricePerItem: Number(priceMatch[1]) } : {}),
    ...(spicePreference !== undefined ? { spicePreference } : {}),
    ...(etaMatch?.[1] ? { etaMinutes: Number(etaMatch[1]) } : {}),
    ...(allergensToAvoid.length > 0 ? { allergensToAvoid } : {}),
    ...(unclear ? { unclear: true } : {}),
  };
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
    cartItems: state.cartSnapshot?.items ?? [],
    lastOrderId: state.lastOrderId,
    pendingClarification: state.pendingClarification,
  };
  const hasReferent =
    state.selectedDishIds.length > 0 ||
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
