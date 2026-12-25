import type { RunnableConfig } from "@langchain/core/runnables";
import * as userService from "../../users/user.service";
import type { AgentStateType } from "../agent.state";

/**
 * Loads the authenticated user's profile and merges it with the
 * extracted intent. The profile is the source of truth for diet,
 * allergens and city: user-stated avoid-allergens are unioned in,
 * never replacing the profile list. Also decides deterministic
 * clarification triggers (vague request, missing referent, missing
 * order reference).
 */
export async function validateContextNode(
  state: AgentStateType,
  _config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  let profileDiet: string;
  let profileAllergens: string[];
  let profileCity: string;
  try {
    const me = await userService.getMe(state.userId);
    profileDiet = me.profile.diet;
    profileAllergens = me.profile.allergens;
    profileCity = me.profile.city;
  } catch {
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
      [...profileAllergens, ...(intent?.allergensToAvoid ?? [])].map((a) =>
        a.toLowerCase(),
      ),
    ),
  ];
  const effectiveCity =
    intent?.city ?? (profileCity.trim() ? profileCity : null);

  let pendingClarification: string | null = null;
  if (intent?.unclear || intent === null) {
    pendingClarification =
      "What would you like to eat? Tell me a dish or cuisine, and your city, budget or allergens to avoid if you have any.";
  } else if (
    intent.action === "add_to_cart" &&
    intent.quantityMode === "total" &&
    state.selectedDishIds.length === 0 &&
    (state.cartSnapshot?.items.length ?? 0) === 0 &&
    intent.dishId === undefined &&
    intent.dishSearch === undefined
  ) {
    pendingClarification =
      "Which dish would you like more of? I don't have a dish selected in this conversation yet.";
  } else if (
    (intent.action === "track_order" || intent.action === "cancel_order") &&
    intent.orderId === undefined &&
    state.lastOrderId === null
  ) {
    pendingClarification =
      "Which order do you mean? I don't have a recent order in this conversation — paste the order ID and I'll help.";
  }

  return {
    profileDiet,
    effectiveAllergens,
    effectiveCity,
    pendingClarification,
    turnOutcome: pendingClarification !== null ? "clarification" : null,
  };
}
