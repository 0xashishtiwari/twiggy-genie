import { createHash } from "node:crypto";
import express from "express";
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

const evalBody = {
  diet: "veg",
  allergens: ["peanut", "dairy"],
  city: "Bengaluru",
  budget: 500,
};

describe("POST /api/eval/token", () => {
  it("returns exactly { token } and persists the dietary profile", async () => {
    const res = await request(app).post("/api/eval/token").send(evalBody).expect(201);

    expect(Object.keys(res.body)).toEqual(["token"]);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.token.length).toBeGreaterThan(20);

    const fake = getFake();
    expect(fake.__users).toHaveLength(1);
    expect(fake.__profiles).toHaveLength(1);
    expect(fake.__profiles[0].diet).toBe("VEG");
    expect(fake.__profiles[0].allergens).toEqual(["peanut", "dairy"]);
    expect(fake.__profiles[0].city).toBe("Bengaluru");
    expect(fake.__profiles[0].defaultBudget).toBe(500);
    expect(fake.__users[0].passwordHash).toBeNull();
  });

  it("stores only the SHA-256 hash of the token", async () => {
    const res = await request(app).post("/api/eval/token").send(evalBody).expect(201);
    const fake = getFake();
    expect(fake.__sessions).toHaveLength(1);
    const expectedHash = createHash("sha256").update(res.body.token).digest("hex");
    expect(fake.__sessions[0].tokenHash).toBe(expectedHash);
    expect(fake.__sessions[0].tokenHash).not.toBe(res.body.token);
    expect(fake.__sessions[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("creates a fresh user and a different token on every request", async () => {
    const first = await request(app).post("/api/eval/token").send(evalBody).expect(201);
    const second = await request(app).post("/api/eval/token").send(evalBody).expect(201);

    expect(first.body.token).not.toBe(second.body.token);
    const fake = getFake();
    expect(fake.__users).toHaveLength(2);
    expect(fake.__users[0].id).not.toBe(fake.__users[1].id);
    expect(fake.__sessions[0].userId).not.toBe(fake.__sessions[1].userId);
  });

  it("rejects missing fields", async () => {
    const res = await request(app)
      .post("/api/eval/token")
      .send({ diet: "veg", city: "Bengaluru" })
      .expect(400);
    expect(res.body.success).toBe(false);
  });

  it("rejects unknown fields (strict contract)", async () => {
    await request(app)
      .post("/api/eval/token")
      .send({ ...evalBody, userId: "00000000-0000-0000-0000-000000000000" })
      .expect(400);
  });

  it("rejects invalid diet and negative budget", async () => {
    await request(app)
      .post("/api/eval/token")
      .send({ ...evalBody, diet: "keto" })
      .expect(400);
    await request(app)
      .post("/api/eval/token")
      .send({ ...evalBody, budget: -10 })
      .expect(400);
  });

  it("issued token authenticates through authenticateEvalToken", async () => {
    const res = await request(app).post("/api/eval/token").send(evalBody).expect(201);
    const token = res.body.token as string;

    const { authenticateEvalToken } = await import(
      "../src/middleware/auth.middleware.js"
    );
    const probe = express();
    probe.get("/whoami", authenticateEvalToken, (req, res) => {
      res.status(200).json({ user: req.user });
    });

    const ok = await request(probe)
      .get("/whoami")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(ok.body.user.id).toBe(getFake().__users[0].id);

    await request(probe)
      .get("/whoami")
      .set("Authorization", "Bearer not-a-real-token")
      .expect(401);

    await request(probe).get("/whoami").expect(401);
  });
});
