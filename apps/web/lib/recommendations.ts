import type { Dish } from "./types";

export interface DishGroup {
  restaurantId: string;
  restaurantName: string;
  dishes: Dish[];
}

/**
 * Groups recommendation dishes by restaurant, preserving
 * first-appearance order of both groups and dishes. Recommendations
 * may span restaurants, but the backend cart is single-restaurant,
 * so grouping makes that constraint visible before the user taps Add.
 */
export function groupDishesByRestaurant(dishes: Dish[]): DishGroup[] {
  const groups: DishGroup[] = [];
  const byId = new Map<string, DishGroup>();
  for (const dish of dishes) {
    let group = byId.get(dish.restaurantId);
    if (!group) {
      group = {
        restaurantId: dish.restaurantId,
        restaurantName: dish.restaurantName ?? "Restaurant",
        dishes: [],
      };
      byId.set(dish.restaurantId, group);
      groups.push(group);
    }
    group.dishes.push(dish);
  }
  return groups;
}
