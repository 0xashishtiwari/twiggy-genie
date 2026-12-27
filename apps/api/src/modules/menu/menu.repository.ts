import type { Dish, Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import type { PaginatedResult } from "../restaurants/restaurant.repository";
import type { DishFilters } from "./menu.service";

function buildDishWhere(
  filters: DishFilters,
  restaurantId?: string,
  search?: string,
): Prisma.DishWhereInput {
  const where: Prisma.DishWhereInput = {};

  if (restaurantId) {
    where.restaurantId = restaurantId;
  }
  if (search) {
    where.name = { contains: search, mode: "insensitive" };
  }
  if (filters.vegType) {
    where.vegType = filters.vegType;
  }
  if (filters.jainFriendly !== undefined) {
    where.jainFriendly = filters.jainFriendly;
  }
  if (filters.spiceLevel !== undefined) {
    where.spiceLevel = filters.spiceLevel;
  }
  if (filters.maxPrice !== undefined) {
    where.price = { lte: filters.maxPrice };
  }

  const excluded = [
    ...(filters.allergen ? [filters.allergen] : []),
    ...(filters.excludeAllergens ?? []),
  ];
  if (excluded.length > 0) {
    where.AND = excluded.map((allergen) => ({
      NOT: { allergens: { has: allergen } },
    }));
  }

  return where;
}

export async function listDishes(
  filters: DishFilters,
  page: number,
  limit: number,
  restaurantId?: string,
  search?: string,
): Promise<PaginatedResult<Dish>> {
  const where = buildDishWhere(filters, restaurantId, search);

  const [items, total] = await Promise.all([
    prisma.dish.findMany({
      where,
      orderBy: [{ rating: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.dish.count({ where }),
  ]);

  return { items, total };
}

/**
 * Distinct restaurant ids having at least one dish matching the
 * filters, in a single query. Replaces the per-restaurant probing
 * the MCP search tool used to do, which turned a filtered search
 * into ~120 sequential round-trips and could exceed client timeouts.
 */
export async function findRestaurantIdsWithMatchingDish(
  filters: DishFilters,
): Promise<string[]> {
  const where = buildDishWhere(filters);
  const rows = await prisma.dish.findMany({
    where,
    select: { restaurantId: true },
    distinct: ["restaurantId"],
  });
  return [...new Set(rows.map((row) => row.restaurantId))];
}

export async function findDishById(id: string): Promise<Dish | null> {
  return prisma.dish.findUnique({ where: { id } });
}

export async function findDishesByIds(ids: string[]): Promise<Dish[]> {
  if (ids.length === 0) return [];
  return prisma.dish.findMany({ where: { id: { in: ids } } });
}
