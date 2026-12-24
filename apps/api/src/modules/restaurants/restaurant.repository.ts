import type { Prisma, Restaurant } from "@prisma/client";
import { prisma } from "../../config/database";
import type { RestaurantListQuery } from "./restaurant.schema";

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

export async function listRestaurants(
  query: RestaurantListQuery,
): Promise<PaginatedResult<Restaurant>> {
  const where: Prisma.RestaurantWhereInput = {};

  if (query.search) {
    where.name = { contains: query.search, mode: "insensitive" };
  }
  if (query.city) {
    where.city = { equals: query.city, mode: "insensitive" };
  }
  if (query.cuisine) {
    where.cuisine = { equals: query.cuisine, mode: "insensitive" };
  }
  if (query.minRating !== undefined) {
    where.rating = { gte: query.minRating };
  }
  if (query.priceBand !== undefined) {
    where.priceBand = query.priceBand;
  }
  if (query.isOpen !== undefined) {
    where.isOpen = query.isOpen;
  }

  const [items, total] = await Promise.all([
    prisma.restaurant.findMany({
      where,
      orderBy: { id: "asc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.restaurant.count({ where }),
  ]);

  return { items, total };
}

export async function findRestaurantById(
  id: string,
): Promise<Restaurant | null> {
  return prisma.restaurant.findUnique({ where: { id } });
}
