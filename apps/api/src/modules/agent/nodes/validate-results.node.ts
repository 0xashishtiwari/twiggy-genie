import type { AgentStateType } from "../agent.state";

/**
 * NODE — Result validation (deterministic, after execution).
 *
 * Verifies execution outcomes against backend facts before any
 * response is generated, so the response layer can never present
 * unverified results as fact:
 * - recommendations must exist and respect the per-item price cap
 * - cart/order outcomes must have a persisted snapshot / real status
 * - errors always carry a specific message
 * Genuine zero-results and tool failures are already distinguished
 * by the execution layer; this node only downgrades unverifiable
 * "success" outcomes to errors.
 */
export async function validateResultsNode(
  state: AgentStateType,
): Promise<Partial<AgentStateType>> {
  const facts = state.turnFacts;
  const fail = (errorMessage: string): Partial<AgentStateType> => ({
    turnOutcome: "error",
    errorMessage,
  });

  switch (state.turnOutcome) {
    case "dishes_found":
    case "menu_found": {
      const count = typeof facts["count"] === "number" ? facts["count"] : null;
      if (
        (count !== null && count <= 0) ||
        state.lastRecommendedDishIds.length === 0
      ) {
        return fail(
          "I couldn't verify those dishes, so I won't show them. Please try again.",
        );
      }
      const cap = state.intent?.maxPricePerItem;
      const dishes = facts["dishes"] as { price?: unknown }[] | undefined;
      if (
        cap !== undefined &&
        Array.isArray(dishes) &&
        dishes.some((d) => typeof d.price === "number" && d.price > cap)
      ) {
        return fail(
          "Some of those dishes are over your stated budget, so I won't show them. Please try again.",
        );
      }
      return {};
    }
    case "dish_added":
    case "usual_added":
      if (!state.cartSnapshot || state.cartSnapshot.items.length === 0) {
        return fail(
          "That cart change couldn't be verified. Please check your cart panel.",
        );
      }
      return {};
    case "order_tracked":
      if (typeof facts["status"] !== "string" || facts["status"].length === 0) {
        return fail(
          "I couldn't verify your order status. Please try tracking it again.",
        );
      }
      return {};
    case "order_placed":
      if (!state.placedOrderId) {
        return fail(
          "That order couldn't be verified as placed. Please check My Orders before retrying.",
        );
      }
      return {};
    case "error":
    case "placement_failed":
      return state.errorMessage
        ? {}
        : fail("Sorry, that didn't work. Please try again.");
    default:
      return {};
  }
}
