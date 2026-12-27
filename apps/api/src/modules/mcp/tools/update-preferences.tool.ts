import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type * as userService from "../../users/user.service";
import { SPICE_PREFERENCE_VALUES, dietSchema } from "../../users/user.validation";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";

export const updatePreferencesInputSchema = z.object({
  diet: dietSchema
    .optional()
    .describe("Lasting diet preference: veg, nonveg, jain or eggetarian."),
  city: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe("Lasting delivery city preference."),
  defaultBudget: z
    .number()
    .int()
    .min(0)
    .max(100_000)
    .optional()
    .describe("Lasting per-order budget in rupees."),
  allergensToAvoid: z
    .array(z.string().trim().min(1).max(50))
    .max(20)
    .optional()
    .describe(
      "Allergens the user wants to avoid going forward. These are MERGED into their saved avoid-list; they never replace it.",
    ),
  spicePreference: z
    .enum(SPICE_PREFERENCE_VALUES)
    .optional()
    .describe("Lasting spice preference: mild, medium or hot."),
});

const updatePreferencesOutputSchema = z.object({
  updatedFields: z.array(z.string()),
});

/**
 * Updates the signed-in user's lasting preferences (diet, city,
 * budget, allergens, spice). Only lasting statements ("I'm
 * vegetarian", "remember: no peanuts", "my budget is 400") belong
 * here — per-request constraints stay in the conversation, not the
 * saved profile. Allergen avoids are unioned with the existing
 * saved list so a new avoid can never silently drop an old one.
 */
export function registerUpdatePreferencesTool(
  server: McpServer,
  context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "update_preferences",
    {
      title: "Update user preferences",
      description:
        "Save a lasting preference change for the signed-in user: diet, city, " +
        "default budget, allergens to avoid (merged into the saved list), or " +
        "spice preference. Call only when the user states a lasting preference " +
        "('I'm vegetarian', 'remember no peanuts', 'my budget is 400'), not for " +
        "constraints that apply only to the current request.",
      inputSchema: updatePreferencesInputSchema,
      outputSchema: updatePreferencesOutputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const payload: Parameters<typeof userService.updateMe>[1] = {};
        const changed: string[] = [];
        if (input.diet !== undefined) {
          payload.diet = input.diet;
          changed.push("diet");
        }
        if (input.city !== undefined) {
          payload.city = input.city;
          changed.push("city");
        }
        if (input.defaultBudget !== undefined) {
          payload.defaultBudget = input.defaultBudget;
          changed.push("budget");
        }
        if (input.spicePreference !== undefined) {
          payload.spicePreference = input.spicePreference;
          changed.push("spicePreference");
        }
        if (
          input.allergensToAvoid !== undefined &&
          input.allergensToAvoid.length > 0
        ) {
          const me = await deps.users.getMe(context.userId);
          payload.allergens = [
            ...new Set([
              ...me.profile.allergens,
              ...input.allergensToAvoid.map((a) => a.toLowerCase()),
            ]),
          ];
          changed.push("allergens");
        }
        const me = await deps.users.updateMe(context.userId, payload);
        const text = `Preferences updated (${changed.join(", ")}). Saved allergens now: ${me.profile.allergens.join(", ") || "none"}.`;
        return toolSuccess(text, { updatedFields: changed });
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
