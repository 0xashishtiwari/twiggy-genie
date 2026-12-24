import type { Restaurant } from "@prisma/client";
import { ApiError } from "../../utils/api-error";
import * as restaurantRepository from "./restaurant.repository";
import type { RestaurantListQuery } from "./restaurant.schema";

export interface RestaurantResponse {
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
  /** Availability alias for clients and future MCP tools. */
  isAvailable: boolean;
  priceBand: number;
}

export function toRestaurantResponse(restaurant: Restaurant): RestaurantResponse {
  return {
    id: restaurant.id,
    name: restaurant.name,
    city: restaurant.city,
    cuisine: restaurant.cuisine,
    description: restaurant.description,
    lat: restaurant.lat,
    lng: restaurant.lng,
    rating: restaurant.rating,
    openHours: restaurant.openHours,
    isOpen: restaurant.isOpen,
    isAvailable: restaurant.isOpen,
    priceBand: restaurant.priceBand,
  };
}

export interface RestaurantListResponse {
  items: RestaurantResponse[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export async function listRestaurants(
  query: RestaurantListQuery,
): Promise<RestaurantListResponse> {
  const { items, total } = await restaurantRepository.listRestaurants(query);
  return {
    items: items.map(toRestaurantResponse),
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getRestaurantById(
  id: string,
): Promise<RestaurantResponse> {
  const restaurant = await restaurantRepository.findRestaurantById(id);
  if (!restaurant) {
    throw ApiError.notFound("Restaurant not found");
  }
  return toRestaurantResponse(restaurant);
}

/** Availability check used before cart/order flows are built. */
export async function checkRestaurantAvailability(
  id: string,
): Promise<{ restaurant: RestaurantResponse; isAvailable: boolean }> {
  const restaurant = await getRestaurantById(id);
  return { restaurant, isAvailable: restaurant.isAvailable };
}
