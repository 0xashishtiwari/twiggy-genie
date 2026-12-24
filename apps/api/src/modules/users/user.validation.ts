import { z } from "zod";

export const DIET_VALUES = ["veg", "nonveg", "jain", "eggetarian"] as const;
export type DietInput = (typeof DIET_VALUES)[number];

export const dietSchema = z.enum(DIET_VALUES);

export const allergenListSchema = z
  .array(z.string().trim().min(1).max(50))
  .max(20)
  .transform((items) => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of items) {
      const normalized = item.toLowerCase();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        result.push(normalized);
      }
    }
    return result;
  });

/**
 * Fields a user may change on their own profile. Anything else in the
 * request body (id, userId, timestamps, auth fields) is stripped by
 * Zod and never reaches the service, preventing mass assignment.
 */
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  city: z.string().trim().max(100).optional(),
  deliveryAddress: z.string().trim().max(500).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  diet: dietSchema.optional(),
  allergens: allergenListSchema.optional(),
  defaultBudget: z.number().int().min(0).max(100_000).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
