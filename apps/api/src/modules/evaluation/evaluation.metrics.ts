import type { EvaluationMetrics, IntentResult } from "./evaluation.types";

/**
 * Pure aggregation over scored intent results. Violation flags are
 * computed by the scorer in evaluation.runner.ts (from the recorded
 * execution facts); this module only sums and averages them.
 *
 * `estimatedAiCostUsd` is 0 for the deterministic runner: no LLM is
 * involved, so there is no model spend to estimate. The optional
 * per-result `llmCostUsd` hook exists for a future LLM-powered mode
 * and defaults to 0 — costs are never fabricated.
 */
export function computeMetrics(
  results: IntentResult[],
  totalIntents: number,
  llmCostByIntentId: ReadonlyMap<number, number> = new Map(),
): EvaluationMetrics {
  const executed = results.length;
  const passed = results.filter((r) => r.passed).length;
  const totalToolCalls = results.reduce((sum, r) => sum + r.toolCalls, 0);
  const totalLatency = results.reduce((sum, r) => sum + r.durationMs, 0);
  const llmCost = results.reduce(
    (sum, r) => sum + (llmCostByIntentId.get(r.intentId) ?? 0),
    0,
  );

  return {
    totalIntents,
    executedIntents: executed,
    passedIntents: passed,
    taskSuccessRate: executed === 0 ? 0 : passed / executed,
    dietaryViolations: results.filter((r) => r.dietaryViolation).length,
    allergenViolations: results.filter((r) => r.allergenViolation).length,
    incorrectRestaurantSelections: results.filter(
      (r) => r.incorrectRestaurantSelection,
    ).length,
    incorrectDishSelections: results.filter((r) => r.incorrectDishSelection)
      .length,
    averageToolCalls: executed === 0 ? 0 : totalToolCalls / executed,
    averageLatencyMs: executed === 0 ? 0 : totalLatency / executed,
    estimatedAiCostUsd: llmCost,
  };
}
