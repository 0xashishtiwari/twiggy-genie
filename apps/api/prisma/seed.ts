import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { prisma } from "../src/config/database";

/**
 * Idempotent catalogue seed. Reads the original JSON dataset from the
 * repository root (/dataset) and upserts every restaurant and dish,
 * preserving the original string IDs (R001..., D0001...). The source
 * files are only read, never modified. Re-running the seed updates
 * existing rows in place instead of duplicating them.
 */
export const restaurantRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.number().int(),
});

export const dishRowSchema = z.object({
  id: z.string(),
  restaurant_id: z.string(),
  name: z.string(),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.number().int(),
  allergens: z.array(z.string()),
  price: z.number(),
  prep_minutes: z.number().int(),
  rating: z.number(),
});

export type RestaurantRow = z.infer<typeof restaurantRowSchema>;
export type DishRow = z.infer<typeof dishRowSchema>;

export function parseRestaurants(input: unknown): RestaurantRow[] {
  return restaurantRowSchema.array().parse(input);
}

export function parseDishes(input: unknown): DishRow[] {
  return dishRowSchema.array().parse(input);
}

const VEG_TYPE_TO_DB = {
  veg: "VEG",
  egg: "EGG",
  nonveg: "NONVEG",
} as const;

function datasetPath(fileName: string): string {
  // prisma/seed.ts -> apps/api -> apps -> repository root -> dataset/
  return resolve(__dirname, "../../../dataset", fileName);
}

function loadDataset<T>(fileName: string, parse: (input: unknown) => T[]): T[] {
  const raw = JSON.parse(readFileSync(datasetPath(fileName), "utf8")) as unknown;
  return parse(raw);
}

const UPSERT_CONCURRENCY = 10;

async function upsertInBatches<T>(
  rows: T[],
  upsert: (row: T) => Promise<unknown>,
): Promise<void> {
  for (let i = 0; i < rows.length; i += UPSERT_CONCURRENCY) {
    const batch = rows.slice(i, i + UPSERT_CONCURRENCY);
    await Promise.all(batch.map((row) => upsert(row)));
  }
}

export async function seedDatabase(): Promise<{
  restaurants: number;
  dishes: number;
}> {
  const restaurants = loadDataset("restaurants.json", parseRestaurants);
  const dishes = loadDataset("dishes.json", parseDishes);

  await upsertInBatches(restaurants, (row) =>
    prisma.restaurant.upsert({
      where: { id: row.id },
      create: {
        id: row.id,
        name: row.name,
        city: row.city,
        cuisine: row.cuisine,
        description: row.description,
        lat: row.lat,
        lng: row.lng,
        rating: row.rating,
        openHours: row.open_hours,
        isOpen: row.is_open,
        priceBand: row.price_band,
      },
      update: {
        name: row.name,
        city: row.city,
        cuisine: row.cuisine,
        description: row.description,
        lat: row.lat,
        lng: row.lng,
        rating: row.rating,
        openHours: row.open_hours,
        isOpen: row.is_open,
        priceBand: row.price_band,
      },
    }),
  );

  await upsertInBatches(dishes, (row) =>
    prisma.dish.upsert({
      where: { id: row.id },
      create: {
        id: row.id,
        restaurantId: row.restaurant_id,
        name: row.name,
        vegType: VEG_TYPE_TO_DB[row.veg_type],
        jainFriendly: row.jain_friendly,
        spiceLevel: row.spice_level,
        allergens: row.allergens,
        price: row.price,
        prepMinutes: row.prep_minutes,
        rating: row.rating,
      },
      update: {
        restaurantId: row.restaurant_id,
        name: row.name,
        vegType: VEG_TYPE_TO_DB[row.veg_type],
        jainFriendly: row.jain_friendly,
        spiceLevel: row.spice_level,
        allergens: row.allergens,
        price: row.price,
        prepMinutes: row.prep_minutes,
        rating: row.rating,
      },
    }),
  );

  const restaurantCount = await prisma.restaurant.count();
  const dishCount = await prisma.dish.count();

  if (restaurantCount !== restaurants.length) {
    throw new Error(
      `Restaurant count mismatch after seed: expected ${restaurants.length}, found ${restaurantCount}`,
    );
  }
  if (dishCount !== dishes.length) {
    throw new Error(
      `Dish count mismatch after seed: expected ${dishes.length}, found ${dishCount}`,
    );
  }

  console.log(
    `[seed] restaurants=${restaurantCount} dishes=${dishCount} (dataset: ${restaurants.length}/${dishes.length})`,
  );
  return { restaurants: restaurantCount, dishes: dishCount };
}

async function main(): Promise<void> {
  try {
    await seedDatabase();
  } finally {
    await prisma.$disconnect();
  }
}

if (
  typeof require !== "undefined" &&
  typeof module !== "undefined" &&
  require.main === module
) {
  main().catch((error: unknown) => {
    console.error("[seed] failed", error);
    process.exit(1);
  });
}
