import { apiClient } from "./client";
import { toApiClientError } from "./errors";
import type {
  ApiEnvelope,
  BackendDish,
  BackendRestaurant,
  Paginated,
} from "./types";
import type { Dish, Restaurant } from "../types";

const SPICE_BY_LEVEL = ["", "Mild", "Medium", "Medium", "Hot", "Hot"] as const;

export function mapRestaurant(row: BackendRestaurant): Restaurant {
  return {
    id: row.id,
    name: row.name,
    rating: row.rating,
    cuisines: [row.cuisine],
    area: row.city,
    city: row.city,
    isOpen: row.isOpen,
    priceBand: row.priceBand,
    description: row.description,
  };
}

export function mapDish(
  row: BackendDish,
  restaurantNames?: Map<string, string>,
): Dish {
  const spice = SPICE_BY_LEVEL[row.spiceLevel];
  return {
    id: row.id,
    restaurantId: row.restaurantId,
    restaurantName:
      restaurantNames?.get(row.restaurantId) ??
      (row as { restaurantName?: string }).restaurantName,
    name: row.name,
    description: "",
    price: row.price,
    vegType: row.vegType,
    isVegetarian: row.vegType !== "nonveg",
    jainFriendly: row.jainFriendly,
    rating: row.rating,
    spiceLevel: spice ? spice : undefined,
    spiceLevelValue: row.spiceLevel,
    allergens: row.allergens,
    tags: [
      row.name.toLowerCase(),
      row.vegType,
      ...(row.jainFriendly ? ["jain"] : []),
      ...row.allergens,
    ],
    isPopular: row.rating >= 4.8,
    prepMinutes: row.prepMinutes,
  };
}

async function fetchAllPages<T>(path: string): Promise<T[]> {
  try {
    const first = await apiClient.get<ApiEnvelope<Paginated<T>>>(path, {
      params: { page: 1, limit: 100 },
    });
    const items: T[] = [...first.data.data.items];
    const totalPages = first.data.data.totalPages;
    const remaining: number[] = [];
    for (let page = 2; page <= totalPages; page += 1) remaining.push(page);

    const BATCH_SIZE = 8;
    for (let i = 0; i < remaining.length; i += BATCH_SIZE) {
      const batch = remaining.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map((page) =>
          apiClient.get<ApiEnvelope<Paginated<T>>>(path, {
            params: { page, limit: 100 },
          }),
        ),
      );
      for (const result of results) {
        items.push(...result.data.data.items);
      }
    }
    return items;
  } catch (err) {
    throw toApiClientError(err);
  }
}

/** Real backend catalogue (120 restaurants). Throws on failure — no mock fallback. */
export async function fetchRestaurants(): Promise<Restaurant[]> {
  const rows = await fetchAllPages<BackendRestaurant>("/restaurants");
  return rows.map(mapRestaurant);
}

/** Real backend dishes (3,000). Throws on failure — no mock fallback. */
export async function fetchDishes(): Promise<Dish[]> {
  const [restaurantRows, dishRows] = await Promise.all([
    fetchAllPages<BackendRestaurant>("/restaurants"),
    fetchAllPages<BackendDish>("/dishes"),
  ]);
  const restaurantNames = new Map(restaurantRows.map((r) => [r.id, r.name]));
  return dishRows.map((row) => mapDish(row, restaurantNames));
}

export async function fetchRestaurantMenu(
  restaurantId: string,
): Promise<Dish[]> {
  try {
    const rows = await fetchAllPages<BackendDish>(
      `/restaurants/${restaurantId}/menu`,
    );
    return rows.map((row) => mapDish(row));
  } catch (err) {
    throw toApiClientError(err);
  }
}
