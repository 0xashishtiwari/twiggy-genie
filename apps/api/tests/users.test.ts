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

beforeAll(async () => {
  const appModule = await import("../src/app.js");
  app = appModule.createApp();
});

beforeEach(() => {
  getFake().__reset();
});

async function loginToken(): Promise<string> {
  await request(app)
    .post("/api/auth/signup")
    .send({
      name: "Profile User",
      email: "profile@example.com",
      password: "StrongPassword123",
    })
    .expect(201);
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: "profile@example.com", password: "StrongPassword123" })
    .expect(200);
  const cookie = ((res.headers["set-cookie"] as string[] | undefined) ?? []).find((c) =>
    c.startsWith("access_token="),
  );
  return cookie!.split(";")[0]!.split("=")[1]!;
}

describe("GET /api/users/me", () => {
  it("returns the authenticated user's profile", async () => {
    const token = await loginToken();
    const res = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.data.user.email).toBe("profile@example.com");
    expect(res.body.data.profile.diet).toBe("nonveg");
    expect(res.body.data.profile.defaultBudget).toBe(500);
  });

  it("rejects unauthenticated requests", async () => {
    await request(app).get("/api/users/me").expect(401);
  });
});

describe("PATCH /api/users/me", () => {
  it("updates name, city, diet, allergens, budget and location", async () => {
    const token = await loginToken();
    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Renamed User",
        city: "Bengaluru",
        diet: "jain",
        allergens: ["Peanut", "peanut", "Dairy"],
        defaultBudget: 750,
        latitude: 12.9716,
        longitude: 77.5946,
        deliveryAddress: "14 100 Feet Road, Indiranagar",
      })
      .expect(200);

    expect(res.body.data.user.name).toBe("Renamed User");
    expect(res.body.data.profile.city).toBe("Bengaluru");
    expect(res.body.data.profile.diet).toBe("jain");
    expect(res.body.data.profile.allergens).toEqual(["peanut", "dairy"]);
    expect(res.body.data.profile.defaultBudget).toBe(750);
    expect(res.body.data.profile.latitude).toBe(12.9716);
    expect(res.body.data.profile.longitude).toBe(77.5946);
    expect(res.body.data.profile.deliveryAddress).toContain("Indiranagar");
  });

  it("updates phone, spice preference and notifications", async () => {
    const token = await loginToken();
    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({
        phone: "+91 98765 43210",
        spicePreference: "hot",
        notifications: false,
        city: "Mumbai",
      })
      .expect(200);

    expect(res.body.data.profile.phone).toBe("+91 98765 43210");
    expect(res.body.data.profile.spicePreference).toBe("hot");
    expect(res.body.data.profile.notifications).toBe(false);
    expect(res.body.data.profile.city).toBe("Mumbai");

    await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ spicePreference: "extra-hot" })
      .expect(400);
  });

  it("rejects an invalid diet value", async () => {
    const token = await loginToken();
    await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ diet: "keto" })
      .expect(400);
  });

  it("rejects out-of-range coordinates", async () => {
    const token = await loginToken();
    await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ latitude: 999 })
      .expect(400);
  });

  it("rejects an empty update body", async () => {
    const token = await loginToken();
    await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({})
      .expect(400);
  });

  it("ignores attempts to change id or other internal fields", async () => {
    const token = await loginToken();
    const before = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    const originalId = before.body.data.user.id as string;

    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ id: "00000000-0000-0000-0000-000000000000", diet: "veg" })
      .expect(200);

    expect(res.body.data.user.id).toBe(originalId);
    expect(res.body.data.profile.diet).toBe("veg");
  });
});
