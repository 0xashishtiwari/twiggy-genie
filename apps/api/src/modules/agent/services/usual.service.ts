import * as orderService from "../../orders/order.service";
import type { UsualFacts } from "../agent.types";

/**
 * Preference memory from past orders. A user's "usual" is their
 * latest order at their most frequently ordered restaurant (ties go
 * to the most recent order): a coherent repeat meal rather than a
 * statistical single dish. `restaurantName` narrows the lookup to
 * the latest order at a named restaurant ("your usual from X?").
 * Cancelled orders never count. Returns null when there is nothing
 * to remember yet.
 */
export async function loadUsualFacts(
  userId: string,
  restaurantName?: string,
): Promise<UsualFacts | null> {
  const list = await orderService.listOrders(userId, { limit: 50 });
  const orders = list.items.filter((order) => order.status !== "CANCELLED");
  if (orders.length === 0) return null;

  const named =
    restaurantName !== undefined && restaurantName.trim().length > 0
      ? orders.filter((order) =>
          order.restaurant.name
            .toLowerCase()
            .includes(restaurantName.trim().toLowerCase()),
        )
      : null;
  if (named !== null && named.length === 0) return null;
  const candidates = named ?? orders;

  // Favourite restaurant = most orders; list is newest-first, so the
  // first-seen order wins count ties.
  const counts = new Map<string, number>();
  for (const order of candidates) {
    counts.set(order.restaurant.id, (counts.get(order.restaurant.id) ?? 0) + 1);
  }
  let favouriteId = candidates[0]!.restaurant.id;
  let favouriteCount = 0;
  for (const order of candidates) {
    const count = counts.get(order.restaurant.id) ?? 0;
    if (count > favouriteCount) {
      favouriteId = order.restaurant.id;
      favouriteCount = count;
    }
  }

  const latest = candidates.find(
    (order) => order.restaurant.id === favouriteId,
  );
  if (!latest || latest.items.length === 0) return null;

  const itemsByDish = new Map<string, UsualFacts["items"][number]>();
  for (const item of latest.items) {
    const existing = itemsByDish.get(item.dishId);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      itemsByDish.set(item.dishId, {
        dishId: item.dishId,
        dishName: item.dishName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      });
    }
  }

  return {
    restaurantId: latest.restaurant.id,
    restaurantName: latest.restaurant.name,
    items: [...itemsByDish.values()].slice(0, 6),
    orderCount: favouriteCount,
    lastOrderedAt: latest.createdAt,
  };
}
