import { z } from "zod";

export const restaurantIdParamSchema = z.object({
  restaurantId: z.string().trim().min(1, "Restaurant ID is required"),
});

export const restaurantListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  cuisine: z.string().trim().min(1).max(100).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  priceBand: z.coerce.number().int().min(1).max(4).optional(),
  isOpen: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type RestaurantListQuery = z.infer<typeof restaurantListQuerySchema>;
export type RestaurantIdParams = z.infer<typeof restaurantIdParamSchema>;
