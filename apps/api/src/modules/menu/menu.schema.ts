import { z } from "zod";

/**
 * Dish veg classification from the dataset: veg, egg, nonveg.
 * Note this is distinct from the user profile Diet enum, which
 * additionally includes jain.
 */
export const VEG_TYPE_VALUES = ["veg", "egg", "nonveg"] as const;
export type VegTypeInput = (typeof VEG_TYPE_VALUES)[number];

const booleanQuery = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const allergenName = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .transform((value) => value.toLowerCase());

const dishFilterFields = {
  vegType: z.enum(VEG_TYPE_VALUES).optional(),
  jainFriendly: booleanQuery.optional(),
  spiceLevel: z.coerce.number().int().min(0).max(5).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  /**
   * Exclude dishes that DECLARE this allergen. Dishes with an empty
   * allergen list have no declared allergens in the dataset; callers
   * handling real allergies must not treat missing data as proof a
   * dish is safe.
   */
  allergen: allergenName.optional(),
  excludeAllergens: z
    .string()
    .trim()
    .max(200)
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean),
    )
    .optional(),
};

export const menuQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  ...dishFilterFields,
});

export const dishListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().min(1).max(100).optional(),
  restaurantId: z.string().trim().min(1).max(50).optional(),
  ...dishFilterFields,
});

export const restaurantMenuParamsSchema = z.object({
  restaurantId: z.string().trim().min(1, "Restaurant ID is required"),
});

export const dishIdParamSchema = z.object({
  dishId: z.string().trim().min(1, "Dish ID is required"),
});

export type MenuQuery = z.infer<typeof menuQuerySchema>;
export type DishListQuery = z.infer<typeof dishListQuerySchema>;
export type RestaurantMenuParams = z.infer<typeof restaurantMenuParamsSchema>;
export type DishIdParams = z.infer<typeof dishIdParamSchema>;
