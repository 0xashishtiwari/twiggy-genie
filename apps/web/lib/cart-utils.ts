import type { CartItem, Dish, Restaurant } from "./types";

export const FREE_DELIVERY_THRESHOLD = 499;

export interface ResolvedCartLine {
  dish: Dish;
  quantity: number;
}

export function resolveCartItems(
  cartItems: CartItem[],
  dishes: Dish[],
): ResolvedCartLine[] {
  return cartItems
    .map((item) => {
      const dish = dishes.find((d) => d.id === item.dishId);
      return dish ? { dish, quantity: item.quantity } : null;
    })
    .filter((line): line is ResolvedCartLine => line !== null);
}

export function cartCount(cartItems: CartItem[]): number {
  return cartItems.reduce((sum, item) => sum + item.quantity, 0);
}

export function cartSubtotal(lines: ResolvedCartLine[]): number {
  return lines.reduce((sum, line) => sum + line.dish.price * line.quantity, 0);
}

export function deliveryFeeFor(
  subtotal: number,
  restaurant: Restaurant | undefined,
): number {
  if (subtotal === 0 || !restaurant) return 0;
  if (subtotal >= FREE_DELIVERY_THRESHOLD) return 0;
  return restaurant.deliveryFee;
}
