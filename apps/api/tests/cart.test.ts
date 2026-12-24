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
    {
      id: "D0005", restaurantId: "R003", name: "Chicken Biryani",
      vegType: "NONVEG", jainFriendly: false, spiceLevel: 5,
      allergens: [], price: new Prisma.Decimal(319), prepMinutes: 22, rating: 4.7,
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

async function createUser(email: string) {
  await request(app)
    .post("/api/auth/signup")
    .send({ name: "Cart Tester", email, password: "StrongPassword123" })
    .expect(201);
  const loginRes = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "StrongPassword123" })
    .expect(200);
  const cookie = ((loginRes.headers["set-cookie"] as string[] | undefined) ?? []).find(
    (c) => c.startsWith("access_token="),
  );
  const token = cookie!.split(";")[0]!.split("=")[1]!;
  const userId = loginRes.body.data.user.id as string;
  return { token, userId };
}

function setProfile(userId: string, patch: Record<string, unknown>): void {
  const profile = getFake().__profiles.find((p: { userId: string }) => p.userId === userId);
  if (!profile) throw new Error("profile not seeded");
  Object.assign(profile, patch);
}

describe("GET /api/cart", () => {
  it("returns an empty cart for a user without one", async () => {
    const { token } = await createUser("empty@example.com");
    const res = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.data).toEqual({
      id: null,
      restaurant: null,
      items: [],
      subtotal: 0,
      totalItemCount: 0,
    });
  });

  it("rejects unauthenticated requests", async () => {
    await request(app).get("/api/cart").expect(401);
    await request(app).post("/api/cart/items").send({ dishId: "D0001" }).expect(401);
  });
});

describe("POST /api/cart/items", () => {
  it("adds an item with server-side price and correct totals", async () => {
    const { token } = await createUser("add@example.com");
    const res = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001" })
      .expect(200);

    expect(res.body.data.restaurant.id).toBe("R001");
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0]).toMatchObject({
      dishId: "D0001",
      dishName: "Mysore Masala Dosa",
      quantity: 1,
      unitPrice: 343,
      itemTotal: 343,
    });
    expect(res.body.data.subtotal).toBe(343);
    expect(res.body.data.totalItemCount).toBe(1);
  });

  it("increments quantity when the same dish is added twice", async () => {
    const { token } = await createUser("twice@example.com");
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001", quantity: 1 })
      .expect(200);
    const res = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001", quantity: 2 })
      .expect(200);

    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
    expect(res.body.data.items[0].itemTotal).toBe(1029);
    expect(res.body.data.subtotal).toBe(1029);
    expect(res.body.data.totalItemCount).toBe(3);
  });

  it("rejects unknown dishes, bad quantities and limit overflow", async () => {
    const { token } = await createUser("invalid@example.com");
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D9999" })
      .expect(404);
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001", quantity: 0 })
      .expect(400);
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001", quantity: 21 })
      .expect(400);

    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0003", quantity: 20 })
      .expect(200);
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0003", quantity: 1 })
      .expect(400);
  });

  it("rejects dishes from a closed restaurant", async () => {
    const { token } = await createUser("closed@example.com");
    const res = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0005" })
      .expect(409);
    expect(res.body.message).toContain("closed");
  });

  it("enforces one restaurant per cart", async () => {
    const { token } = await createUser("mix@example.com");
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001" })
      .expect(200);
    const res = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0004" })
      .expect(409);
    expect(res.body.message).toContain("another restaurant");

    const cart = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(cart.body.data.items).toHaveLength(1);
  });

  it("validates diet preferences against the stored profile", async () => {
    const veg = await createUser("veg@example.com");
    setProfile(veg.userId, { diet: "VEG" });
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${veg.token}`)
      .send({ dishId: "D0002" })
      .expect(403);
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${veg.token}`)
      .send({ dishId: "D0001" })
      .expect(200);

    const jain = await createUser("jain@example.com");
    setProfile(jain.userId, { diet: "JAIN" });
    // Vegetarian but not Jain-friendly.
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${jain.token}`)
      .send({ dishId: "D0004" })
      .expect(403);
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${jain.token}`)
      .send({ dishId: "D0001" })
      .expect(200);
  });

  it("blocks dishes declaring a profile allergen", async () => {
    const { token, userId } = await createUser("allergy@example.com");
    setProfile(userId, { diet: "NONVEG", allergens: ["peanut"] });
    const res = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0002" })
      .expect(403);
    expect(res.body.message).toContain("peanut");
  });
});

describe("update and remove items", () => {
  it("updates quantity and rejects zero", async () => {
    const { token } = await createUser("update@example.com");
    const added = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001" })
      .expect(200);
    const itemId = added.body.data.items[0].id as string;

    const updated = await request(app)
      .patch(`/api/cart/items/${itemId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 5 })
      .expect(200);
    expect(updated.body.data.items[0].quantity).toBe(5);
    expect(updated.body.data.items[0].itemTotal).toBe(1715);
    expect(updated.body.data.subtotal).toBe(1715);

    await request(app)
      .patch(`/api/cart/items/${itemId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 0 })
      .expect(400);
  });

  it("removes an item and 404s when it is already gone", async () => {
    const { token } = await createUser("remove@example.com");
    const added = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001" })
      .expect(200);
    const itemId = added.body.data.items[0].id as string;

    const removed = await request(app)
      .delete(`/api/cart/items/${itemId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(removed.body.data.items).toHaveLength(0);
    expect(removed.body.data.subtotal).toBe(0);

    await request(app)
      .delete(`/api/cart/items/${itemId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(404);
  });

  it("rejects invalid item IDs with 400", async () => {
    const { token } = await createUser("badid@example.com");
    await request(app)
      .patch("/api/cart/items/not-a-uuid")
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 2 })
      .expect(400);
  });
});

describe("clear cart and ownership", () => {
  it("clears all items but keeps the cart", async () => {
    const { token } = await createUser("clear@example.com");
    const added = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0001" })
      .expect(200);
    const cartId = added.body.data.id as string;
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0003" })
      .expect(200);

    const cleared = await request(app)
      .delete("/api/cart")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(cleared.body.data.id).toBe(cartId);
    expect(cleared.body.data.items).toHaveLength(0);
    expect(cleared.body.data.subtotal).toBe(0);
    expect(cleared.body.data.restaurant).toBeNull();
  });

  it("hides other users' cart items behind 404", async () => {
    const owner = await createUser("owner@example.com");
    const added = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ dishId: "D0001" })
      .expect(200);
    const itemId = added.body.data.items[0].id as string;

    const intruder = await createUser("intruder@example.com");
    await request(app)
      .patch(`/api/cart/items/${itemId}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ quantity: 9 })
      .expect(404);
    await request(app)
      .delete(`/api/cart/items/${itemId}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .expect(404);

    const cart = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${owner.token}`)
      .expect(200);
    expect(cart.body.data.items[0].quantity).toBe(1);
  });
});
