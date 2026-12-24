import { z } from "zod";
import { allergenListSchema, dietSchema } from "../users/user.validation";

/**
 * Exact contract for POST /api/eval/token. The schema is strict:
 * missing or unknown fields are rejected, so callers get a clear
 * 400 instead of a silently misconfigured evaluation user.
 */
export const evalTokenSchema = z
  .object({
    diet: dietSchema,
    allergens: allergenListSchema,
    city: z.string().trim().min(1, "City is required").max(100),
    budget: z
      .number()
      .int("Budget must be a whole number of rupees")
      .min(0)
      .max(100_000),
  })
  .strict();

export type EvalTokenInput = z.infer<typeof evalTokenSchema>;
