import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Prisma } from "@prisma/client";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakePrisma } from "./fake-prisma";

vi.hoisted(() => {
  process.env["DATABASE_URL"] = "postgresql://fake:fake@localhost:5432/fake";
  process.env["JWT_SECRET"] = "test-secret-with-at-least-32-characters";
  process.env["NODE_ENV"] = "test";
  process.env["WEB_URL"] = "http://localhost:3000";
});

vi.mock("../src/config/database", async () => {
  const { createFakePrisma } = await import("./fake-prisma.js");
  const prisma = createFakePrisma();
  (globalThis as unknown as { __fakePrisma: unknown }).__fakePrisma = prisma;
  return { prisma, default: prisma };
});

function getFake(): FakePrisma {
  return (globalThis as unknown as { __fakePrisma: FakePrisma }).__fakePrisma;
}

let app: ReturnType<typeof import("../src/app").createApp>;

function seedCatalogue(): void {
  const fake = getFake();
  fake.__restaurants.push(
    {
      id: "R001", name: "Chaat Hub 1", city: "Bengaluru", cuisine: "South Indian",
      description: "South Indian favourites in Bengaluru, cooked fresh.",
      lat: 13.04221, lng: 77.61355, rating: 4.7, openHours: "10:00-23:00",
      isOpen: true, priceBand: 2,
    },
    {
      id: "R002", name: "Dosa Express 2", city: "Bengaluru", cuisine: "South Indian",
      description: "South Indian favourites in Bengaluru, cooked fresh.",
      lat: 13.05, lng: 77.62, rating: 4.2, openHours: "10:00-23:00",
      isOpen: true, priceBand: 1,
    },
    {
      id: "R003", name: "Biryani House 3", city: "Hyderabad", cuisine: "Biryani",
      description: "Biryani favourites in Hyderabad, cooked fresh.",
      lat: 17.38, lng: 78.48, rating: 4.9, openHours: "18:00-02:00",
      isOpen: false, priceBand: 3,
    },
  );
  fake.__dishes.push(
    {
      id: "D0001", restaurantId: "R001", name: "Mysore Masala Dosa",
      vegType: "VEG", jainFriendly: true, spiceLevel: 4, allergens: [],
      price: new Prisma.Decimal(343), prepMinutes: 10, rating: 4.1,
    },
    {
      id: "D0002", restaurantId: "R001", name: "Chettinad Chicken",
      vegType: "NONVEG", jainFriendly: false, spiceLevel: 3,
      allergens: ["peanut"], price: new Prisma.Decimal(286), prepMinutes: 18, rating: 3.3,
    },
    {
      id: "D0003", restaurantId: "R001", name: "Rava Upma",
      vegType: "VEG", jainFriendly: true, spiceLevel: 1,
      allergens: ["gluten", "tree_nut"], price: new Prisma.Decimal(199),
      prepMinutes: 10, rating: 4.6,
    },
    {
      id: "D0004", restaurantId: "R002", name: "Paneer Dosa",
      vegType: "VEG", jainFriendly: false, spiceLevel: 2,
      allergens: ["dairy"], price: new Prisma.Decimal(249), prepMinutes: 12, rating: 4.4,
    },
  );
}

beforeAll(async () => {
  const appModule = await import("../src/app.js");
  app = appModule.createApp();
});

beforeEach(() => {
  getFake().__reset();
  seedCatalogue();
});

describe("GET /api/restaurants", () => {
  it("lists restaurants with pagination metadata", async () => {
    const res = await request(app).get("/api/restaurants?limit=2&page=1").expect(200);
    expect(res.body.data.total).toBe(3);
    expect(res.body.data.totalPages).toBe(2);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.items[0].id).toBe("R001");

    const page2 = await request(app).get("/api/restaurants?limit=2&page=2").expect(200);
    expect(page2.body.data.items).toHaveLength(1);
    expect(page2.body.data.items[0].id).toBe("R003");
  });

  it("searches by name and filters by city, cuisine, rating and price band", async () => {
    const search = await request(app).get("/api/restaurants?search=chaat").expect(200);
    expect(search.body.data.items.map((r: { id: string }) => r.id)).toEqual(["R001"]);

    const city = await request(app).get("/api/restaurants?city=bengaluru").expect(200);
    expect(city.body.data.total).toBe(2);

    const cuisine = await request(app).get("/api/restaurants?cuisine=Biryani").expect(200);
    expect(cuisine.body.data.items.map((r: { id: string }) => r.id)).toEqual(["R003"]);

    const rating = await request(app).get("/api/restaurants?minRating=4.8").expect(200);
    expect(rating.body.data.items.map((r: { id: string }) => r.id)).toEqual(["R003"]);

    const band = await request(app).get("/api/restaurants?priceBand=1").expect(200);
    expect(band.body.data.items.map((r: { id: string }) => r.id)).toEqual(["R002"]);
  });

  it("filters by availability and exposes isAvailable", async () => {
    const closed = await request(app).get("/api/restaurants?isOpen=false").expect(200);
    expect(closed.body.data.items).toHaveLength(1);
    expect(closed.body.data.items[0].id).toBe("R003");
    expect(closed.body.data.items[0].isOpen).toBe(false);
    expect(closed.body.data.items[0].isAvailable).toBe(false);

    const open = await request(app).get("/api/restaurants/R001").expect(200);
    expect(open.body.data.isAvailable).toBe(true);
  });

  it("rejects invalid query parameters with 400", async () => {
    await request(app).get("/api/restaurants?limit=101").expect(400);
    await request(app).get("/api/restaurants?page=0").expect(400);
    await request(app).get("/api/restaurants?priceBand=9").expect(400);
    await request(app).get("/api/restaurants?minRating=6").expect(400);
  });

  it("returns 404 for an unknown restaurant ID", async () => {
    const res = await request(app).get("/api/restaurants/R999").expect(404);
    expect(res.body.success).toBe(false);
  });
});

describe("menu and dishes", () => {
  it("returns the restaurant menu with pagination shape", async () => {
    const res = await request(app).get("/api/restaurants/R001/menu").expect(200);
    expect(res.body.data.total).toBe(3);
    // Highest rated first.
    expect(res.body.data.items[0].id).toBe("D0003");
  });

  it("returns 404 when the restaurant does not exist", async () => {
    await request(app).get("/api/restaurants/R999/menu").expect(404);
  });

  it("filters the menu by veg type, Jain-friendly, spice and max price", async () => {
    const veg = await request(app).get("/api/restaurants/R001/menu?vegType=veg").expect(200);
    expect(veg.body.data.total).toBe(2);

    const jain = await request(app)
      .get("/api/restaurants/R001/menu?jainFriendly=true")
      .expect(200);
    expect(jain.body.data.items.map((d: { id: string }) => d.id).sort()).toEqual([
      "D0001",
      "D0003",
    ]);

    const spice = await request(app)
      .get("/api/restaurants/R001/menu?spiceLevel=1")
      .expect(200);
    expect(spice.body.data.items.map((d: { id: string }) => d.id)).toEqual(["D0003"]);

    const price = await request(app)
      .get("/api/restaurants/R001/menu?maxPrice=250")
      .expect(200);
    expect(price.body.data.items.map((d: { id: string }) => d.id)).toEqual(["D0003"]);
  });

  it("excludes dishes declaring a filtered allergen", async () => {
    const res = await request(app)
      .get("/api/restaurants/R001/menu?allergen=peanut")
      .expect(200);
    const ids = res.body.data.items.map((d: { id: string }) => d.id);
    expect(ids).not.toContain("D0002");
    expect(ids).toHaveLength(2);

    const multi = await request(app)
      .get("/api/restaurants/R001/menu?excludeAllergens=gluten,dairy")
      .expect(200);
    expect(
      multi.body.data.items.map((d: { id: string }) => d.id).sort(),
    ).toEqual(["D0001", "D0002"]);
  });

  it("gets a dish by ID with dataset semantics", async () => {
    const res = await request(app).get("/api/dishes/D0003").expect(200);
    expect(res.body.data).toMatchObject({
      id: "D0003",
      restaurantId: "R001",
      vegType: "veg",
      jainFriendly: true,
      spiceLevel: 1,
      allergens: ["gluten", "tree_nut"],
      price: 199,
      prepMinutes: 10,
      rating: 4.6,
    });
    await request(app).get("/api/dishes/D9999").expect(404);
  });

  it("searches dishes by name and combined filters", async () => {
    const byName = await request(app).get("/api/dishes?q=dosa").expect(200);
    expect(byName.body.data.total).toBe(2);

    const byType = await request(app).get("/api/dishes?vegType=nonveg").expect(200);
    expect(byType.body.data.items.map((d: { id: string }) => d.id)).toEqual(["D0002"]);

    const combined = await request(app)
      .get("/api/dishes?restaurantId=R002&vegType=veg")
      .expect(200);
    expect(combined.body.data.items.map((d: { id: string }) => d.id)).toEqual(["D0004"]);
  });

  it("rejects invalid dish filters with 400", async () => {
    await request(app).get("/api/dishes?vegType=keto").expect(400);
    await request(app).get("/api/dishes?spiceLevel=9").expect(400);
    await request(app).get("/api/dishes?maxPrice=-1").expect(400);
  });
});

describe("dataset seed data", () => {
  it("parses all 120 restaurants and 3000 dishes with preserved IDs", async () => {
    const { parseDishes, parseRestaurants } = await import("../prisma/seed.js");
    const restaurants = parseRestaurants(
      JSON.parse(
        readFileSync(resolve(__dirname, "../../../dataset/restaurants.json"), "utf8"),
      ) as unknown,
    );
    const dishes = parseDishes(
      JSON.parse(
        readFileSync(resolve(__dirname, "../../../dataset/dishes.json"), "utf8"),
      ) as unknown,
    );

    expect(restaurants).toHaveLength(120);
    expect(dishes).toHaveLength(3000);
    expect(restaurants[0]?.id).toBe("R001");
    expect(dishes[0]?.id).toBe("D0001");

    const restaurantIds = new Set(restaurants.map((r) => r.id));
    const orphans = dishes.filter((d) => !restaurantIds.has(d.restaurant_id));
    expect(orphans).toHaveLength(0);

    const perRestaurant = new Map<string, number>();
    for (const dish of dishes) {
      perRestaurant.set(dish.restaurant_id, (perRestaurant.get(dish.restaurant_id) ?? 0) + 1);
    }
    expect([...perRestaurant.values()].every((count) => count === 25)).toBe(true);
  });
});
