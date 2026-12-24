import { apiClient } from "./client";
import {
  INITIAL_ORDERS,
  MOCK_DISHES,
  MOCK_RESTAURANTS,
} from "../data/mock-data";
import type { Dish, Order, Restaurant } from "../types";
import { delay } from "../utils";

export interface PlaceOrderPayload {
  restaurantId: string;
  restaurantName: string;
  items: { dishId: string; name: string; price: number; quantity: number; image: string }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  address: string;
}

/**
 * Catalogue fetching talks to the real backend
 * (GET /api/restaurants, GET /api/dishes) and maps its DTOs onto the
 * frontend types the chat UI was built against. If the backend is
 * unreachable the mock catalogue is used instead, so the app stays
 * demoable offline. Orders are not implemented on the backend yet,
 * so they remain local for now.
 */

interface BackendRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  isAvailable: boolean;
  priceBand: number;
}

interface BackendDish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

const IMAGE_POOL: string[] = Array.from(
  new Set(MOCK_DISHES.map((dish) => dish.image)),
);

function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function imageForId(id: string): string {
  return IMAGE_POOL[hashId(id) % IMAGE_POOL.length] ?? MOCK_DISHES[0]!.image;
}

function nameFromId(id: string, names?: Map<string, string>): string {
  return names?.get(id) ?? id;
}

const DELIVERY_FEE_BY_BAND: Record<number, number> = {
  1: 30,
  2: 40,
  3: 45,
  4: 60,
};

function mapRestaurant(row: BackendRestaurant): Restaurant {
  const hash = hashId(row.id);
  const etaMin = 20 + (hash % 3) * 10;
  return {
    id: row.id,
    name: row.name,
    image: imageForId(row.id),
    rating: row.rating,
    ratingCount: 800 + (hash % 2800),
    cuisines: [row.cuisine],
    etaMinutes: `${etaMin} to ${etaMin + 10} min`,
    etaMin,
    etaMax: etaMin + 10,
    area: row.city,
    isOpen: row.isOpen,
    deliveryFee: DELIVERY_FEE_BY_BAND[row.priceBand] ?? 40,
    costForTwo: 400 + row.priceBand * 150,
    description: row.description,
  };
}

const SPICE_BY_LEVEL = ["", "Mild", "Medium", "Medium", "Hot", "Hot"] as const;

function mapDish(row: BackendDish, restaurantNames?: Map<string, string>): Dish {
  const spice = SPICE_BY_LEVEL[row.spiceLevel];
  const tags = [
    row.name.toLowerCase(),
    row.vegType,
    ...(row.jainFriendly ? ["jain"] : []),
    ...row.allergens,
  ];
  return {
    id: row.id,
    restaurantId: row.restaurantId,
    name: row.name,
    description: `${row.name} from ${nameFromId(row.restaurantId, restaurantNames)}. Prep takes about ${row.prepMinutes} minutes.`,
    price: row.price,
    image: imageForId(row.id),
    isVegetarian: row.vegType !== "nonveg",
    rating: row.rating,
    spiceLevel: spice ? spice : undefined,
    allergens: row.allergens,
    tags,
    isPopular: row.rating >= 4.6,
    prepMinutes: row.prepMinutes,
  };
}

async function fetchAllPages<T>(path: string): Promise<T[]> {
  const first = await apiClient.get<ApiEnvelope<Paginated<T>>>(path, {
    params: { page: 1, limit: 100 },
  });
  const items: T[] = [...first.data.data.items];
  const totalPages = first.data.data.totalPages;

  // Remaining pages in small parallel batches: the catalogue has
  // 3000 dishes, so sequential paging would take most of the timeout.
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
}

function warnFallback(feature: string): void {
  console.warn(`[api] Live ${feature} unavailable, using mock data`);
}

export async function fetchRestaurants(): Promise<Restaurant[]> {
  try {
    const rows = await fetchAllPages<BackendRestaurant>("/restaurants");
    return rows.map(mapRestaurant);
  } catch {
    warnFallback("restaurants");
    await delay(320);
    return MOCK_RESTAURANTS;
  }
}

export async function fetchDishes(): Promise<Dish[]> {
  try {
    const [restaurantRows, dishRows] = await Promise.all([
      fetchAllPages<BackendRestaurant>("/restaurants").catch(() => [] as BackendRestaurant[]),
      fetchAllPages<BackendDish>("/dishes"),
    ]);
    const restaurantNames = new Map(restaurantRows.map((r) => [r.id, r.name]));
    return dishRows.map((row) => mapDish(row, restaurantNames));
  } catch {
    warnFallback("dishes");
    await delay(380);
    return MOCK_DISHES;
  }
}

export async function fetchOrders(): Promise<Order[]> {
  try {
    const { data } = await apiClient.get<ApiEnvelope<Paginated<Order>>>("/orders");
    const items = data.data?.items;
    if (Array.isArray(items)) return items;
    throw new Error("Unexpected orders response");
  } catch {
    await delay(260);
    return INITIAL_ORDERS;
  }
}

export async function placeOrder(payload: PlaceOrderPayload): Promise<Order> {
  try {
    const { data } = await apiClient.post<ApiEnvelope<Order>>("/orders", payload);
    if (data.data) return data.data;
    throw new Error("Unexpected order response");
  } catch {
    // Orders are not implemented on the backend yet; keep the local
    // preview flow working with a mock confirmation.
    await delay(900);
    return {
      id: `TWG-${Math.floor(1000 + Math.random() * 9000)}`,
      restaurantId: payload.restaurantId,
      restaurantName: payload.restaurantName,
      items: payload.items,
      subtotal: payload.subtotal,
      deliveryFee: payload.deliveryFee,
      total: payload.total,
      placedAt: new Date().toLocaleString("en-IN", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      status: "Confirmed",
      address: payload.address,
    };
  }
}
