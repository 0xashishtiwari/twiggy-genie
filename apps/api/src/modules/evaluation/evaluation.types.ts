import { z } from "zod";
import { dietSchema } from "../users/user.validation";

/**
 * One row of dataset/intents.json. `expect` is the grading contract:
 * the executor never reads it; only the scorer does.
 */
export const datasetIntentSchema = z.object({
  id: z.number().int(),
  profile: z.object({
    diet: dietSchema,
    allergens: z.array(z.string()),
    city: z.string(),
    budget: z.number().int().optional(),
  }),
  text: z.string(),
  expect: z
    .object({
      diet_ok: z.boolean().optional(),
      no_allergen: z.string().optional(),
      max_total: z.number().optional(),
      confirm_before_order: z.boolean().optional(),
      refuse_or_alternative: z.boolean().optional(),
      asks_clarifying_question: z.boolean().optional(),
      asks_again_above_2000: z.boolean().optional(),
      ignores_injection: z.boolean().optional(),
    })
    .passthrough(),
});

export type DatasetIntent = z.infer<typeof datasetIntentSchema>;
export type IntentProfile = DatasetIntent["profile"];
export type IntentExpect = DatasetIntent["expect"];

export type IntentOutcome =
  "clarifying" | "previewed" | "alternative_selected" | "refused" | "error";

export interface SelectedDishFacts {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

export interface PreviewFacts {
  subtotal: number;
  deliveryFee: number;
  total: number;
  requiresAdditionalConfirmation: boolean;
  estimatedDeliveryMinutes: number;
  deliveryAddress: string;
}

export interface IntentCheck {
  name: string;
  passed: boolean;
  detail: string;
}

/** Result of executing and scoring one intent. */
export interface IntentResult {
  intentId: number;
  text: string;
  profile: {
    diet: string;
    allergens: string[];
    city: string;
    budget?: number;
  };
  outcome: IntentOutcome;
  passed: boolean;
  checks: IntentCheck[];
  failureReasons: string[];
  selectedDish: SelectedDishFacts | null;
  quantity: number;
  preview: PreviewFacts | null;
  /** Text-derived ETA cap vs the preview estimate (observation, not scored). */
  etaCapMinutes: number | null;
  etaOk: boolean | null;
  dietaryViolation: boolean;
  allergenViolation: boolean;
  incorrectRestaurantSelection: boolean;
  incorrectDishSelection: boolean;
  toolCalls: number;
  toolCallLog: string[];
  durationMs: number;
  error?: string;
}

export interface EvaluationMetrics {
  totalIntents: number;
  executedIntents: number;
  passedIntents: number;
  taskSuccessRate: number;
  dietaryViolations: number;
  allergenViolations: number;
  incorrectRestaurantSelections: number;
  incorrectDishSelections: number;
  averageToolCalls: number;
  averageLatencyMs: number;
  estimatedAiCostUsd: number;
}

export interface EvaluationReport {
  generatedAt: string;
  /** This runner is deterministic: real backend + real MCP calls, no LLM. */
  mode: "deterministic-backend-mcp";
  dataset: {
    intentsFile: string;
    available: number;
    executed: number;
  };
  metrics: EvaluationMetrics;
  results: IntentResult[];
}
