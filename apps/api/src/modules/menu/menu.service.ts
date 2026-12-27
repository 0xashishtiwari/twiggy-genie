import type { Dish, VegType } from "@prisma/client";
import { ApiError } from "../../utils/api-error";
import * as restaurantService from "../restaurants/restaurant.service";
import * as menuRepository from "./menu.repository";
import type {
  DishListQuery,
  MenuQuery,
  VegTypeInput,
} from "./menu.schema";

export interface DishFilters {
  vegType?: VegType;
  jainFriendly?: boolean;
  spiceLevel?: number;
  maxPrice?: number;
  allergen?: string;
  excludeAllergens?: string[];
}

const VEG_TYPE_TO_DB: Record<VegTypeInput, VegType> = {
  veg: "VEG",
  egg: "EGG",
  nonveg: "NONVEG",
};

const VEG_TYPE_TO_API: Record<VegType, VegTypeInput> = {
  VEG: "veg",
  EGG: "egg",
  NONVEG: "nonveg",
};

export interface DishResponse {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegTypeInput;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

export function toDishResponse(dish: Dish): DishResponse {
  return {
    id: dish.id,
    restaurantId: dish.restaurantId,
    name: dish.name,
    vegType: VEG_TYPE_TO_API[dish.vegType],
    jainFriendly: dish.jainFriendly,
    spiceLevel: dish.spiceLevel,
    allergens: dish.allergens,
    price: dish.price.toNumber(),
    prepMinutes: dish.prepMinutes,
    rating: dish.rating,
  };
}

export interface DishListResponse {
  items: DishResponse[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function toFilters(query: MenuQuery | DishListQuery): DishFilters {
  return {
    vegType: query.vegType ? VEG_TYPE_TO_DB[query.vegType] : undefined,
    jainFriendly: query.jainFriendly,
    spiceLevel: query.spiceLevel,
    maxPrice: query.maxPrice,
    allergen: query.allergen,
    excludeAllergens: query.excludeAllergens,
  };
}

function toListResponse(
  result: { items: Dish[]; total: number },
  page: number,
  limit: number,
): DishListResponse {
  return {
    items: result.items.map(toDishResponse),
    page,
    limit,
    total: result.total,
    totalPages: Math.max(1, Math.ceil(result.total / limit)),
  };
}

export async function getRestaurantMenu(
  restaurantId: string,
  query: MenuQuery,
): Promise<DishListResponse> {
  // 404 when the restaurant does not exist, instead of an empty menu.
  await restaurantService.getRestaurantById(restaurantId);
  const result = await menuRepository.listDishes(
    toFilters(query),
    query.page,
    query.limit,
    restaurantId,
  );
  return toListResponse(result, query.page, query.limit);
}

export async function getDishById(dishId: string): Promise<DishResponse> {
  const dish = await menuRepository.findDishById(dishId);
  if (!dish) {
    throw ApiError.notFound("Dish not found");
  }
  return toDishResponse(dish);
}

/**
 * Restaurant ids with at least one dish matching the given filters
 * (one dish must satisfy all of them), in a single query. Used by
 * the MCP search tool for its menu-based filters.
 */
export async function findRestaurantIdsWithMatchingDish(filters: {
  vegType?: VegTypeInput;
  maxPrice?: number;
}): Promise<string[]> {
  return menuRepository.findRestaurantIdsWithMatchingDish({
    vegType: filters.vegType
      ? VEG_TYPE_TO_DB[filters.vegType]
      : undefined,
    maxPrice: filters.maxPrice,
  });
}

export async function searchDishes(
  query: DishListQuery,
): Promise<DishListResponse> {
  const result = await menuRepository.listDishes(
    toFilters(query),
    query.page,
    query.limit,
    query.restaurantId,
    query.q,
  );
  return toListResponse(result, query.page, query.limit);
}
