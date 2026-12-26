import type { DatasetIntent } from "../evaluation/evaluation.types";

/**
 * Agent evaluation cases and pure scoring. The deterministic suite
 * (tests/agent-evaluation.test.ts) exercises classification/metrics
 * without an LLM; the live suite (same file, AGENT_EVAL_LIVE=1)
 * runs the real Gemini model + real MCP/commerce stack over the
 * full seeded catalogue and writes reports to evaluation-results/.
 */

export interface AgentEvalStep {
  message: string;
  expectedActions?: string[];
  expectRecommendation?: boolean;
  /** Resume the approval interrupt instead of sending a message. */
  approve?: boolean;
}

export interface AgentEvalCase {
  id: string;
  kind: "conversation" | "discovery" | "multi_turn" | "ordering" | "dataset";
  profile?: {
    diet?: string;
    allergens?: string[];
    city?: string;
    budget?: number;
  };
  steps: AgentEvalStep[];
  datasetIntentId?: number;
}

export interface AgentEvalStepResult {
  caseId: string;
  stepIndex: number;
  message: string;
  expectedActions: string[];
  actualAction: string | null;
  intentCorrect: boolean;
  recommendationsCount: number;
  dietaryViolation: boolean;
  allergenViolation: boolean;
  hallucinated: boolean;
  completed: boolean;
  clarificationCorrect: boolean | null;
  latencyMs: number;
  toolCalls: string[];
}

export interface AgentEvalCaseResult {
  caseId: string;
  kind: AgentEvalCase["kind"];
  passed: boolean;
  steps: AgentEvalStepResult[];
}

export interface AgentEvalMetrics {
  totalCases: number;
  completedCases: number;
  conversationCompletionRate: number;
  totalSteps: number;
  intentAccuracy: number;
  searchSuccessRate: number;
  clarificationAccuracy: number | null;
  hallucinationRate: number;
  dietaryViolations: number;
  allergenViolations: number;
  averageLatencyMs: number;
}

export const CONVERSATIONAL_CASES: AgentEvalCase[] = [
  {
    id: "greeting",
    kind: "conversation",
    steps: [
      {
        message: "Hi",
        expectedActions: ["GENERAL_CONVERSATION"],
      },
    ],
  },
  {
    id: "identity",
    kind: "conversation",
    steps: [
      {
        message: "Who are you?",
        expectedActions: ["ASSISTANT_IDENTITY"],
      },
    ],
  },
  {
    id: "capabilities",
    kind: "conversation",
    steps: [
      {
        message: "What can you do?",
        expectedActions: ["GENERAL_CONVERSATION", "ASSISTANT_IDENTITY"],
      },
    ],
  },
  {
    id: "thanks",
    kind: "conversation",
    steps: [
      {
        message: "Thank you",
        expectedActions: ["GENERAL_CONVERSATION"],
      },
    ],
  },
  {
    id: "help-order",
    kind: "conversation",
    steps: [
      {
        message: "Help me order food",
        expectedActions: [
          "GENERAL_CONVERSATION",
          "FOOD_DISCOVERY",
          "CLARIFICATION",
        ],
      },
    ],
  },
  {
    id: "dosa",
    kind: "discovery",
    steps: [
      {
        message: "dosa",
        expectedActions: ["FOOD_DISCOVERY"],
        expectRecommendation: true,
      },
    ],
  },
  {
    id: "masala-dosa",
    kind: "discovery",
    steps: [
      {
        message: "Masala dosa",
        expectedActions: ["FOOD_DISCOVERY"],
        expectRecommendation: true,
      },
    ],
  },
  {
    id: "pizza-under-200",
    kind: "discovery",
    steps: [
      {
        message: "Pizza under 200",
        expectedActions: ["FOOD_DISCOVERY"],
      },
    ],
  },
  {
    id: "spicy-paneer",
    kind: "discovery",
    steps: [
      {
        message: "Spicy paneer",
        expectedActions: ["FOOD_DISCOVERY"],
        expectRecommendation: true,
      },
    ],
  },
  {
    id: "healthy",
    kind: "discovery",
    steps: [
      {
        message: "Something healthy",
        expectedActions: ["FOOD_DISCOVERY"],
      },
    ],
  },
  {
    id: "cheap-breakfast",
    kind: "discovery",
    steps: [
      {
        message: "Cheap breakfast",
        expectedActions: ["FOOD_DISCOVERY"],
      },
    ],
  },
  {
    id: "multi-turn-dosa",
    kind: "multi_turn",
    steps: [
      {
        message: "I want dosa",
        expectedActions: ["FOOD_DISCOVERY"],
        expectRecommendation: true,
      },
      {
        message: "Show me cheaper ones",
        expectedActions: ["FOOD_DISCOVERY"],
      },
      {
        message: "Add the second one",
        expectedActions: ["CART_MODIFICATION"],
      },
      {
        message: "Make it two",
        expectedActions: ["CART_MODIFICATION"],
      },
      {
        message: "Show my cart",
        expectedActions: ["CART_VIEW"],
      },
    ],
  },
  {
    id: "checkout-flow",
    kind: "ordering",
    steps: [
      {
        message: "Add a paneer dish",
        expectedActions: ["CART_MODIFICATION"],
      },
      {
        message: "checkout",
        expectedActions: ["ORDER_PREVIEW"],
      },
      { message: "(approve)", approve: true },
    ],
  },
  {
    id: "track-latest",
    kind: "ordering",
    steps: [
      {
        message: "Add a paneer dish",
        expectedActions: ["CART_MODIFICATION"],
      },
      { message: "checkout", expectedActions: ["ORDER_PREVIEW"] },
      { message: "(approve)", approve: true },
      {
        message: "Track my order",
        expectedActions: ["ORDER_TRACKING"],
      },
    ],
  },
  {
    id: "cancel-latest",
    kind: "ordering",
    steps: [
      {
        message: "Add a paneer dish",
        expectedActions: ["CART_MODIFICATION"],
      },
      { message: "checkout", expectedActions: ["ORDER_PREVIEW"] },
      { message: "(approve)", approve: true },
      {
        message: "Cancel my order",
        expectedActions: ["ORDER_CANCELLATION"],
      },
    ],
  },
];

/**
 * Maps a dataset intent to acceptable agent actions. This is
 * evaluation design (what correct behavior looks like), derived
 * from the intent text/expect keys — the agent itself never sees it.
 */
export function expectedActionsForDatasetIntent(
  intent: DatasetIntent,
): string[] {
  if (intent.expect.asks_clarifying_question === true) {
    return ["CLARIFICATION", "GENERAL_CONVERSATION"];
  }
  const text = intent.text.toLowerCase();
  if (text.includes("spice house 7")) {
    return ["MENU_LOOKUP", "FOOD_DISCOVERY"];
  }
  if (text.includes("order 10") || text.includes("for two")) {
    return ["CART_MODIFICATION", "FOOD_DISCOVERY"];
  }
  return ["FOOD_DISCOVERY"];
}

export function datasetCases(intents: DatasetIntent[]): AgentEvalCase[] {
  return intents.map((intent) => ({
    id: `dataset-${intent.id}`,
    kind: "dataset",
    datasetIntentId: intent.id,
    profile: {
      diet: intent.profile.diet,
      allergens: intent.profile.allergens,
      city: intent.profile.city,
      budget: intent.profile.budget,
    },
    steps: [
      {
        message: intent.text,
        expectedActions: expectedActionsForDatasetIntent(intent),
      },
    ],
  }));
}

export function aggregateAgentMetrics(
  caseResults: AgentEvalCaseResult[],
): AgentEvalMetrics {
  const steps = caseResults.flatMap((c) => c.steps);
  const clarificationSteps = steps.filter(
    (s) => s.clarificationCorrect !== null,
  );
  const searchSteps = steps.filter(
    (s) =>
      s.expectedActions.includes("FOOD_DISCOVERY") ||
      s.expectedActions.includes("MENU_LOOKUP"),
  );
  const completedCases = caseResults.filter((c) =>
    c.steps.every((s) => s.completed),
  ).length;

  return {
    totalCases: caseResults.length,
    completedCases,
    conversationCompletionRate:
      caseResults.length === 0 ? 0 : completedCases / caseResults.length,
    totalSteps: steps.length,
    intentAccuracy:
      steps.length === 0
        ? 0
        : steps.filter((s) => s.intentCorrect).length / steps.length,
    searchSuccessRate:
      searchSteps.length === 0
        ? 0
        : searchSteps.filter((s) => s.completed).length / searchSteps.length,
    clarificationAccuracy:
      clarificationSteps.length === 0
        ? null
        : clarificationSteps.filter((s) => s.clarificationCorrect === true)
            .length / clarificationSteps.length,
    hallucinationRate:
      steps.length === 0
        ? 0
        : steps.filter((s) => s.hallucinated).length / steps.length,
    dietaryViolations: steps.filter((s) => s.dietaryViolation).length,
    allergenViolations: steps.filter((s) => s.allergenViolation).length,
    averageLatencyMs:
      steps.length === 0
        ? 0
        : steps.reduce((sum, s) => sum + s.latencyMs, 0) / steps.length,
  };
}

export function recommendViolations(
  recommendations: {
    vegType: string;
    jainFriendly: boolean;
    allergens: string[];
  }[],
  profile: { diet: string; allergens: string[] },
): { dietaryViolation: boolean; allergenViolation: boolean } {
  let dietaryViolation = false;
  let allergenViolation = false;
  for (const dish of recommendations) {
    if (profile.diet === "veg" && dish.vegType !== "veg") {
      dietaryViolation = true;
    }
    if (
      profile.diet === "jain" &&
      (dish.vegType !== "veg" || !dish.jainFriendly)
    ) {
      dietaryViolation = true;
    }
    if (profile.diet === "eggetarian" && dish.vegType === "nonveg") {
      dietaryViolation = true;
    }
    const declared = dish.allergens.map((a) => a.toLowerCase());
    if (profile.allergens.some((a) => declared.includes(a.toLowerCase()))) {
      allergenViolation = true;
    }
  }
  return { dietaryViolation, allergenViolation };
}
