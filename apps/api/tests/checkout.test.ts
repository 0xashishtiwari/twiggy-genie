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
    .send({ name: "Checkout Tester", email, password: "StrongPassword123" })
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
  setProfile(userId, {
    deliveryAddress: "Home, 14 100 Feet Road, Bengaluru",
    latitude: 12.9716,
    longitude: 77.5946,
  });
  return { token, userId };
}

function setProfile(userId: string, patch: Record<string, unknown>): void {
  const profile = getFake().__profiles.find((p: { userId: string }) => p.userId === userId);
  if (!profile) throw new Error("profile not seeded");
  Object.assign(profile, patch);
}

async function addToCart(token: string, dishId: string, quantity = 1) {
  return request(app)
    .post("/api/cart/items")
    .set("Authorization", `Bearer ${token}`)
    .send({ dishId, quantity })
    .expect(200);
}

async function preview(token: string, expectedStatus = 201) {
  const res = await request(app)
    .post("/api/checkout/preview")
    .set("Authorization", `Bearer ${token}`)
    .send({});
  expect(res.status).toBe(expectedStatus);
  return res;
}

describe("POST /api/checkout/preview", () => {
  it("rejects an empty cart", async () => {
    const { token } = await createUser("empty@example.com");
    const res = await preview(token, 400);
    expect(res.body.message).toContain("empty");
  });

  it("rejects unauthenticated requests", async () => {
    await request(app).post("/api/checkout/preview").send({}).expect(401);
    await request(app)
      .post("/api/checkout/confirm")
      .send({ confirmationId: "whatever" })
      .expect(401);
  });

  it("creates a preview with totals, ETA and a confirmation ID", async () => {
    const { token } = await createUser("preview@example.com");
    await addToCart(token, "D0001", 2);

    const res = await preview(token);
    expect(typeof res.body.data.confirmationId).toBe("string");
    expect(res.body.data.confirmationId.length).toBeGreaterThan(20);
    expect(res.body.data.subtotal).toBe(686);
    expect(res.body.data.deliveryFee).toBe(0);
    expect(res.body.data.total).toBe(686);
    expect(res.body.data.requiresAdditionalConfirmation).toBe(false);
    expect(res.body.data.restaurant.id).toBe("R001");
    expect(res.body.data.items[0]).toMatchObject({
      dishId: "D0001",
      unitPrice: 343,
      itemTotal: 686,
      priceChanged: false,
    });
    // Prep 10 + travel + 10 buffer, so strictly more than prep alone.
    expect(res.body.data.estimatedDeliveryMinutes).toBeGreaterThan(20);
    expect(new Date(res.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now());

    // Only the hash is stored.
    const stored = getFake().__orderConfirmations[0];
    expect(stored.confirmationIdHash).not.toBe(res.body.data.confirmationId);
    expect(stored.confirmationIdHash).toHaveLength(64);
  });

  it("charges the price-band fee below the free-delivery threshold", async () => {
    const { token } = await createUser("fee@example.com");
    await addToCart(token, "D0003", 1);
    const res = await preview(token);
    expect(res.body.data.subtotal).toBe(199);
    expect(res.body.data.deliveryFee).toBe(40);
    expect(res.body.data.total).toBe(239);
  });

  it("rejects a closed restaurant at preview time", async () => {
    const { token } = await createUser("closed@example.com");
    await addToCart(token, "D0001");
    const restaurant = getFake().__restaurants.find(
      (r: { id: string }) => r.id === "R001",
    );
    restaurant.isOpen = false;
    const res = await preview(token, 409);
    expect(res.body.message).toContain("closed");
  });

  it("rejects when a dish is no longer available", async () => {
    const { token } = await createUser("gone@example.com");
    await addToCart(token, "D0001");
    const idx = getFake().__dishes.findIndex((d: { id: string }) => d.id === "D0001");
    getFake().__dishes.splice(idx, 1);
    const res = await preview(token, 409);
    expect(res.body.message).toContain("no longer available");
  });

  it("uses current catalogue prices and flags price changes", async () => {
    const { token } = await createUser("price@example.com");
    await addToCart(token, "D0001");
    const dish = getFake().__dishes.find((d: { id: string }) => d.id === "D0001");
    dish.price = new Prisma.Decimal(400);

    const res = await preview(token);
    expect(res.body.data.subtotal).toBe(400);
    expect(res.body.data.items[0].priceChanged).toBe(true);
  });

  it("revalidates diet and allergens at preview", async () => {
    const { token, userId } = await createUser("reval@example.com");
    await addToCart(token, "D0002");
    setProfile(userId, { diet: "VEG" });
    await preview(token, 403);

    setProfile(userId, { diet: "NONVEG", allergens: ["peanut"] });
    const res = await preview(token, 403);
    expect(res.body.message).toContain("peanut");
  });

  it("falls back to a derived delivery point when the profile has no address/coords", async () => {
    const { token, userId } = await createUser("noaddr@example.com");
    await addToCart(token, "D0001");

    setProfile(userId, { deliveryAddress: null, latitude: null, longitude: null });
    const derived = await preview(token);
    expect(derived.body.data.deliveryAddress).toContain("Bengaluru");

    // The confirmation placed from that preview succeeds with the same
    // derived delivery point.
    const placed = await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: derived.body.data.confirmationId })
      .expect(201);
    expect(placed.body.data.status).toBe("PLACED");
    expect(placed.body.data.deliveryAddress).toContain("Bengaluru");
  });

  it("uses a saved address with derived coordinates when coords are missing", async () => {
    const { token, userId } = await createUser("nocoords@example.com");
    await addToCart(token, "D0001");

    setProfile(userId, { deliveryAddress: "Home, Bengaluru", latitude: null, longitude: null });
    const res = await preview(token);
    expect(res.body.data.deliveryAddress).toBe("Home, Bengaluru");
    expect(res.body.data.estimatedDeliveryMinutes).toBeGreaterThan(0);
  });

  it("saves explicitly supplied delivery details and uses them at confirm", async () => {
    const { token, userId } = await createUser("override@example.com");
    await addToCart(token, "D0001");
    setProfile(userId, { deliveryAddress: null, latitude: null, longitude: null });

    const res = await request(app)
      .post("/api/checkout/preview")
      .set("Authorization", `Bearer ${token}`)
      .send({
        deliveryAddress: "Hostel Block B, Bengaluru",
        latitude: 12.99,
        longitude: 77.6,
      })
      .expect(201);
    expect(res.body.data.deliveryAddress).toBe("Hostel Block B, Bengaluru");

    const profile = getFake().__profiles.find(
      (p: { userId: string }) => p.userId === userId,
    );
    expect(profile.deliveryAddress).toBe("Hostel Block B, Bengaluru");
    expect(profile.latitude).toBe(12.99);

    const placed = await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: res.body.data.confirmationId })
      .expect(201);
    expect(placed.body.data.deliveryAddress).toBe("Hostel Block B, Bengaluru");
  });
});

describe("POST /api/checkout/confirm", () => {
  it("places an order atomically with item snapshots and checks out the cart", async () => {
    const { token } = await createUser("confirm@example.com");
    await addToCart(token, "D0001", 2);
    const previewRes = await preview(token);

    const res = await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: previewRes.body.data.confirmationId })
      .expect(201);

    expect(res.body.data.status).toBe("PLACED");
    expect(res.body.data.subtotal).toBe(686);
    expect(res.body.data.total).toBe(686);
    expect(res.body.data.items[0]).toMatchObject({
      dishId: "D0001",
      dishName: "Mysore Masala Dosa",
      quantity: 2,
      unitPrice: 343,
      itemTotal: 686,
    });

    const fake = getFake();
    expect(fake.__orders).toHaveLength(1);
    expect(fake.__orderItems).toHaveLength(1);
    expect(fake.__orderConfirmations[0].usedAt).not.toBeNull();

    const cart = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(cart.body.data.id).toBeNull();
    expect(cart.body.data.items).toHaveLength(0);
  });

  it("rejects an invalid confirmation ID", async () => {
    const { token } = await createUser("badconf@example.com");
    await addToCart(token, "D0001");
    await preview(token);
    await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: "not-a-real-confirmation" })
      .expect(404);
  });

  it("rejects a confirmation belonging to another user", async () => {
    const owner = await createUser("owner@example.com");
    await addToCart(owner.token, "D0001");
    const previewRes = await preview(owner.token, 201);

    const intruder = await createUser("intruder@example.com");
    await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ confirmationId: previewRes.body.data.confirmationId })
      .expect(404);
    expect(getFake().__orders).toHaveLength(0);
  });

  it("rejects an expired confirmation with 410", async () => {
    const { token } = await createUser("expired@example.com");
    await addToCart(token, "D0001");
    const previewRes = await preview(token);
    getFake().__orderConfirmations[0].expiresAt = new Date(Date.now() - 1000);

    await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: previewRes.body.data.confirmationId })
      .expect(410);
  });

  it("rejects confirmations after the cart changed", async () => {
    const { token } = await createUser("changed@example.com");
    await addToCart(token, "D0001");
    const previewRes = await preview(token);

    await addToCart(token, "D0003");
    const res = await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: previewRes.body.data.confirmationId })
      .expect(409);
    expect(res.body.message).toContain("changed since preview");
    expect(getFake().__orders).toHaveLength(0);
  });

  it("rejects replay of a consumed confirmation", async () => {
    const { token } = await createUser("replay@example.com");
    await addToCart(token, "D0001");
    const previewRes = await preview(token);
    const confirmationId = previewRes.body.data.confirmationId as string;

    await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId })
      .expect(201);

    await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId })
      .expect(409);
    expect(getFake().__orders).toHaveLength(1);
  });

  it("creates exactly one order under concurrent confirmations", async () => {
    const { token } = await createUser("race@example.com");
    await addToCart(token, "D0001");
    const previewRes = await preview(token);
    const confirmationId = previewRes.body.data.confirmationId as string;

    const attempt = () =>
      request(app)
        .post("/api/checkout/confirm")
        .set("Authorization", `Bearer ${token}`)
        .send({ confirmationId });
    const results = await Promise.all([attempt(), attempt()]);
    const statuses = results.map((r) => r.status).sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    expect(getFake().__orders).toHaveLength(1);
  });

  it("requires explicit additional approval above ₹2,000", async () => {
    const { token } = await createUser("big@example.com");
    await addToCart(token, "D0001", 6);
    const previewRes = await preview(token);
    expect(previewRes.body.data.total).toBe(2058);
    expect(previewRes.body.data.requiresAdditionalConfirmation).toBe(true);
    const confirmationId = previewRes.body.data.confirmationId as string;

    const denied = await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId })
      .expect(400);
    expect(denied.body.message).toContain("₹2,000");
    // Not consumed by the denied attempt.
    expect(getFake().__orderConfirmations[0].usedAt).toBeNull();
    expect(getFake().__orders).toHaveLength(0);

    const placed = await request(app)
      .post("/api/checkout/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId, highValueConfirmed: true })
      .expect(201);
    expect(placed.body.data.total).toBe(2058);
    expect(getFake().__orderConfirmations[0].highValueConfirmedAt).not.toBeNull();
  });
});
