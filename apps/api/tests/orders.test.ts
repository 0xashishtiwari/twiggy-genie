import { Prisma } from "@prisma/client";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakePrisma } from "./fake-prisma";
import {
  advanceOrder,
  runSimulatorTick,
} from "../src/modules/orders/order-simulator.service";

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
  );
  fake.__dishes.push(
    {
      id: "D0001", restaurantId: "R001", name: "Mysore Masala Dosa",
      vegType: "VEG", jainFriendly: true, spiceLevel: 4, allergens: [],
      price: new Prisma.Decimal(343), prepMinutes: 10, rating: 4.1,
    },
    {
      id: "D0003", restaurantId: "R001", name: "Rava Upma",
      vegType: "VEG", jainFriendly: true, spiceLevel: 1,
      allergens: ["gluten", "tree_nut"], price: new Prisma.Decimal(199),
      prepMinutes: 10, rating: 4.6,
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
    .send({ name: "Order Tester", email, password: "StrongPassword123" })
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
  const profile = getFake().__profiles.find(
    (p: { userId: string }) => p.userId === userId,
  );
  Object.assign(profile, {
    deliveryAddress: "Home, 14 100 Feet Road, Bengaluru",
    latitude: 12.9716,
    longitude: 77.5946,
  });
  return { token, userId };
}

async function placeOrder(token: string): Promise<string> {
  await request(app)
    .post("/api/cart/items")
    .set("Authorization", `Bearer ${token}`)
    .send({ dishId: "D0001", quantity: 2 })
    .expect(200);
  const previewRes = await request(app)
    .post("/api/checkout/preview")
    .set("Authorization", `Bearer ${token}`)
    .send({})
    .expect(201);
  const confirmRes = await request(app)
    .post("/api/checkout/confirm")
    .set("Authorization", `Bearer ${token}`)
    .send({ confirmationId: previewRes.body.data.confirmationId })
    .expect(201);
  return confirmRes.body.data.id as string;
}

function orderRow(orderId: string) {
  const row = getFake().__orders.find((o: { id: string }) => o.id === orderId);
  if (!row) throw new Error("order not seeded");
  return row;
}

function ageOrder(orderId: string, ageMs: number): void {
  orderRow(orderId).updatedAt = new Date(Date.now() - ageMs);
}

describe("GET /api/orders", () => {
  it("returns an empty history for a new user", async () => {
    const { token } = await createUser("empty@example.com");
    const res = await request(app)
      .get("/api/orders")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.data).toEqual({ items: [], nextCursor: null, hasMore: false });
  });

  it("paginates newest first with a cursor", async () => {
    const { token } = await createUser("hist@example.com");
    const first = await placeOrder(token);
    const second = await placeOrder(token);
    const third = await placeOrder(token);

    // Deterministic createdAt ordering regardless of ms ties.
    const base = Date.now();
    getFake().__orders.forEach((o: { createdAt: Date }, i: number) => {
      o.createdAt = new Date(base + i * 1000);
    });

    const page1 = await request(app)
      .get("/api/orders?limit=2")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(page1.body.data.items.map((o: { id: string }) => o.id)).toEqual([
      third,
      second,
    ]);
    expect(page1.body.data.hasMore).toBe(true);
    expect(page1.body.data.nextCursor).toBe(second);
    expect(page1.body.data.items[0].restaurant.name).toBe("Chaat Hub 1");
    expect(page1.body.data.items[0].items[0].dishName).toBe("Mysore Masala Dosa");

    const page2 = await request(app)
      .get(`/api/orders?limit=2&cursor=${page1.body.data.nextCursor}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(page2.body.data.items.map((o: { id: string }) => o.id)).toEqual([first]);
    expect(page2.body.data.hasMore).toBe(false);
    expect(page2.body.data.nextCursor).toBeNull();
  });

  it("filters by status", async () => {
    const { token } = await createUser("filter@example.com");
    const placed = await placeOrder(token);
    const other = await placeOrder(token);
    orderRow(other).status = "PREPARING";

    const res = await request(app)
      .get("/api/orders?status=PREPARING")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.data.items.map((o: { id: string }) => o.id)).toEqual([other]);

    const placedRes = await request(app)
      .get("/api/orders?status=PLACED")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(placedRes.body.data.items.map((o: { id: string }) => o.id)).toEqual([placed]);
  });

  it("rejects invalid query values and unauthenticated calls", async () => {
    const { token } = await createUser("badq@example.com");
    await request(app).get("/api/orders").expect(401);
    await request(app)
      .get("/api/orders?limit=51")
      .set("Authorization", `Bearer ${token}`)
      .expect(400);
    await request(app)
      .get("/api/orders?status=SHIPPED")
      .set("Authorization", `Bearer ${token}`)
      .expect(400);
    await request(app)
      .get("/api/orders?cursor=not-a-uuid")
      .set("Authorization", `Bearer ${token}`)
      .expect(400);
  });
});

describe("GET /api/orders/:orderId and track", () => {
  it("returns complete order details with snapshots", async () => {
    const { token } = await createUser("detail@example.com");
    const orderId = await placeOrder(token);

    const res = await request(app)
      .get(`/api/orders/${orderId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.data).toMatchObject({
      id: orderId,
      status: "PLACED",
      subtotal: 686,
      deliveryFee: 0,
      total: 686,
      deliveryAddress: "Home, 14 100 Feet Road, Bengaluru",
    });
    expect(res.body.data.restaurant.name).toBe("Chaat Hub 1");
    expect(res.body.data.items[0]).toMatchObject({
      dishId: "D0001",
      dishName: "Mysore Masala Dosa",
      quantity: 2,
      unitPrice: 343,
      itemTotal: 686,
    });
    expect(res.body.data.estimatedDeliveryAt).toBeTruthy();
  });

  it("returns tracking with the initial history entry", async () => {
    const { token } = await createUser("track@example.com");
    const orderId = await placeOrder(token);

    const res = await request(app)
      .get(`/api/orders/${orderId}/track`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.data.status).toBe("PLACED");
    expect(res.body.data.history).toHaveLength(1);
    expect(res.body.data.history[0]).toMatchObject({
      previousStatus: null,
      newStatus: "PLACED",
    });
    expect(res.body.data.estimatedDeliveryAt).toBeTruthy();
  });

  it("404s unknown and malformed IDs", async () => {
    const { token } = await createUser("missing@example.com");
    await request(app)
      .get("/api/orders/00000000-0000-0000-0000-000000000000")
      .set("Authorization", `Bearer ${token}`)
      .expect(404);
    await request(app)
      .get("/api/orders/not-a-uuid")
      .set("Authorization", `Bearer ${token}`)
      .expect(400);
  });

  it("hides other users' orders behind 404 everywhere", async () => {
    const owner = await createUser("owner@example.com");
    const orderId = await placeOrder(owner.token);
    const intruder = await createUser("intruder@example.com");

    await request(app)
      .get(`/api/orders/${orderId}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .expect(404);
    await request(app)
      .get(`/api/orders/${orderId}/track`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .expect(404);
    await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({})
      .expect(404);
    expect(orderRow(orderId).status).toBe("PLACED");
  });
});

describe("cancellation", () => {
  it("cancels a PLACED order with reason, idempotently", async () => {
    const { token } = await createUser("cancel@example.com");
    const orderId = await placeOrder(token);

    const res = await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "Changed my mind" })
      .expect(200);
    expect(res.body.data.status).toBe("CANCELLED");
    expect(res.body.data.cancellationReason).toBe("Changed my mind");
    expect(res.body.data.cancelledAt).toBeTruthy();

    const track = await request(app)
      .get(`/api/orders/${orderId}/track`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(track.body.data.history).toHaveLength(2);
    expect(track.body.data.history[1]).toMatchObject({
      previousStatus: "PLACED",
      newStatus: "CANCELLED",
    });

    const again = await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${token}`)
      .send({})
      .expect(200);
    expect(again.body.data.status).toBe("CANCELLED");
    const trackAgain = await request(app)
      .get(`/api/orders/${orderId}/track`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(trackAgain.body.data.history).toHaveLength(2);
  });

  it("rejects cancellation after PREPARING", async () => {
    const { token } = await createUser("late@example.com");
    const orderId = await placeOrder(token);
    orderRow(orderId).status = "PREPARING";

    const res = await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${token}`)
      .send({})
      .expect(409);
    expect(res.body.message).toContain("no longer be cancelled");
    expect(orderRow(orderId).status).toBe("PREPARING");
  });
});

describe("order simulator", () => {
  it("advances due orders through the lifecycle, one stage per tick", async () => {
    const { token } = await createUser("sim@example.com");
    const orderId = await placeOrder(token);

    // Not due yet.
    ageOrder(orderId, 5_000);
    await runSimulatorTick();
    expect(orderRow(orderId).status).toBe("PLACED");

    // PLACED (20s) -> ACCEPTED.
    ageOrder(orderId, 30_000);
    const first = await runSimulatorTick();
    expect(first.advanced).toBe(1);
    expect(orderRow(orderId).status).toBe("ACCEPTED");

    // Immediate second tick: ACCEPTED needs 40s in stage, no jump.
    const second = await runSimulatorTick();
    expect(second.advanced).toBe(0);
    expect(orderRow(orderId).status).toBe("ACCEPTED");

    // ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED.
    ageOrder(orderId, 50_000);
    await runSimulatorTick();
    expect(orderRow(orderId).status).toBe("PREPARING");

    ageOrder(orderId, 70_000);
    await runSimulatorTick();
    expect(orderRow(orderId).status).toBe("OUT_FOR_DELIVERY");

    ageOrder(orderId, 100_000);
    await runSimulatorTick();
    expect(orderRow(orderId).status).toBe("DELIVERED");

    const track = await request(app)
      .get(`/api/orders/${orderId}/track`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(track.body.data.history.map((h: { newStatus: string }) => h.newStatus)).toEqual([
      "PLACED",
      "ACCEPTED",
      "PREPARING",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ]);
  });

  it("rejects invalid transitions without writing history", async () => {
    const { token } = await createUser("invalid@example.com");
    const orderId = await placeOrder(token);
    const before = getFake().__orderStatusHistories.length;

    const moved = await advanceOrder(orderId, "DELIVERED", "PLACED");
    expect(moved).toBe(false);
    expect(orderRow(orderId).status).toBe("PLACED");
    expect(getFake().__orderStatusHistories).toHaveLength(before);
  });

  it("never advances cancelled or delivered orders", async () => {
    const { token } = await createUser("terminal@example.com");
    const cancelledId = await placeOrder(token);
    await request(app)
      .post(`/api/orders/${cancelledId}/cancel`)
      .set("Authorization", `Bearer ${token}`)
      .send({})
      .expect(200);

    const deliveredId = await placeOrder(token);
    orderRow(deliveredId).status = "DELIVERED";

    ageOrder(cancelledId, 300_000);
    ageOrder(deliveredId, 300_000);
    const result = await runSimulatorTick();
    expect(result.advanced).toBe(0);
    expect(orderRow(cancelledId).status).toBe("CANCELLED");
    expect(orderRow(deliveredId).status).toBe("DELIVERED");
  });

  it("is idempotent under concurrent ticks", async () => {
    const { token } = await createUser("race@example.com");
    const orderId = await placeOrder(token);
    ageOrder(orderId, 30_000);

    const results = await Promise.all([
      runSimulatorTick(),
      runSimulatorTick(),
    ]);
    const totalAdvanced = results.reduce((sum, r) => sum + r.advanced, 0);
    expect(totalAdvanced).toBe(1);
    expect(orderRow(orderId).status).toBe("ACCEPTED");
    const acceptedEntries = getFake().__orderStatusHistories.filter(
      (h: { newStatus: string }) => h.newStatus === "ACCEPTED",
    );
    expect(acceptedEntries).toHaveLength(1);
  });
});
