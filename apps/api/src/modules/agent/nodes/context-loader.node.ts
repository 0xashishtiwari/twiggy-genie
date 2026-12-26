import * as userService from "../../users/user.service";
import type { AgentStateType } from "../agent.state";
import { loadUsualFacts } from "../services/usual.service";

/**
 * NODE 1 — Context loader (deterministic, no LLM).
 *
 * Loads trusted backend context BEFORE understanding so the primary
 * LLM call interprets the message against real profile facts instead
 * of guessing. Context stays separated by lifetime:
 * - permanent profile: diet, allergens, city, lat/lng (loaded here)
 * - conversation state: messages, last recommendations, cart snapshot
 *   (already checkpointed in state; no extra fetch needed)
 * - preference memory: usual-from-past-orders summary (best-effort)
 *
 * Identity comes only from the authenticated request (state.userId
 * was set by the service from the verified session). A profile load
 * failure is recorded as `contextError` and turned into an error
 * outcome by the policy node — understanding never proceeds on
 * guessed diet/allergen data.
 */
export async function loadContextNode(
  state: AgentStateType,
): Promise<Partial<AgentStateType>> {
  let profileDiet: string;
  let profileAllergens: string[];
  let profileCity: string;
  let profileLatitude: number | null;
  let profileLongitude: number | null;
  try {
    const me = await userService.getMe(state.userId);
    profileDiet = me.profile.diet;
    profileAllergens = me.profile.allergens;
    profileCity = me.profile.city;
    profileLatitude = me.profile.latitude;
    profileLongitude = me.profile.longitude;
  } catch {
    return {
      profileDiet: null,
      profileAllergens: [],
      profileCity: null,
      profileLatitude: null,
      profileLongitude: null,
      usualFacts: null,
      contextError: "profile_load_failed",
    };
  }

  let usualFacts: AgentStateType["usualFacts"] = null;
  try {
    usualFacts = await loadUsualFacts(state.userId);
  } catch {
    usualFacts = null;
  }

  return {
    profileDiet,
    profileAllergens,
    profileCity,
    profileLatitude,
    profileLongitude,
    usualFacts,
    contextError: null,
  };
}
