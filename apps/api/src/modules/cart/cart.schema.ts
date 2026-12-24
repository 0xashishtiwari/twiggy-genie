import { z } from "zod";

export const MAX_QUANTITY_PER_DISH = 20;

export const addToCartSchema = z.object({
  dishId: z.string().trim().min(1, "Dish ID is required"),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(MAX_QUANTITY_PER_DISH, `Quantity cannot exceed ${MAX_QUANTITY_PER_DISH}`)
    .optional()
    .default(1),
});

export const updateCartItemQuantitySchema = z.object({
  // Zero is rejected on purpose: removing an item is done with
  // DELETE /api/cart/items/:itemId, never by setting quantity to 0.
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1. Use DELETE to remove an item.")
    .max(MAX_QUANTITY_PER_DISH, `Quantity cannot exceed ${MAX_QUANTITY_PER_DISH}`),
});

export const cartItemIdParamSchema = z.object({
  itemId: z.string().uuid("Invalid cart item ID"),
});

export type AddToCartInput = z.infer<typeof addToCartSchema>;
export type UpdateCartItemQuantityInput = z.infer<
  typeof updateCartItemQuantitySchema
>;
export type CartItemIdParams = z.infer<typeof cartItemIdParamSchema>;
