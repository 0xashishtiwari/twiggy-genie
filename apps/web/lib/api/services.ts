import { apiClient, USING_LIVE_API } from "./client";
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

export async function fetchRestaurants(): Promise<Restaurant[]> {
  if (USING_LIVE_API) {
    try {
      const { data } = await apiClient.get<Restaurant[]>("/restaurants");
      return data;
    } catch {
      return MOCK_RESTAURANTS;
    }
  }
  await delay(320);
  return MOCK_RESTAURANTS;
}

export async function fetchDishes(): Promise<Dish[]> {
  if (USING_LIVE_API) {
    try {
      const { data } = await apiClient.get<Dish[]>("/dishes");
      return data;
    } catch {
      return MOCK_DISHES;
    }
  }
  await delay(380);
  return MOCK_DISHES;
}

export async function fetchOrders(): Promise<Order[]> {
  if (USING_LIVE_API) {
    try {
      const { data } = await apiClient.get<Order[]>("/orders");
      return data;
    } catch {
      return INITIAL_ORDERS;
    }
  }
  await delay(260);
  return INITIAL_ORDERS;
}

export async function placeOrder(payload: PlaceOrderPayload): Promise<Order> {
  if (USING_LIVE_API) {
    const { data } = await apiClient.post<Order>("/orders", payload);
    return data;
  }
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
