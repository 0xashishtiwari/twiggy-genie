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

const signupBody = {
  name: "Test User",
  email: "Test@Example.com",
  password: "StrongPassword123",
};

function signup() {
  return request(app).post("/api/auth/signup").send(signupBody);
}

async function loginAndGetToken() {
  await signup();
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: "test@example.com", password: "StrongPassword123" })
    .expect(200);
  const cookie = ((res.headers["set-cookie"] as string[] | undefined) ?? []).find((c) =>
    c.startsWith("access_token="),
  );
  if (!cookie) throw new Error("Login did not set access_token cookie");
  return cookie.split(";")[0]!.split("=")[1]!;
}

describe("health", () => {
  it("GET /health returns the documented shape", async () => {
    const res = await request(app).get("/health").expect(200);
    expect(res.body).toEqual({
      success: true,
      message: "Twiggy Genie API is running",
    });
  });
});

describe("signup", () => {
  it("creates user and profile, normalizes email, hides password hash", async () => {
    const res = await signup().expect(201);
    expect(res.body.data.user.email).toBe("test@example.com");
    expect(res.body.data.profile.diet).toBe("nonveg");
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
    expect(getFake().__users).toHaveLength(1);
    expect(getFake().__profiles).toHaveLength(1);
    expect(getFake().__users[0].passwordHash).toBeTruthy();
    expect(getFake().__users[0].passwordHash).not.toContain("StrongPassword123");
  });

  it("rejects duplicate email with 409", async () => {
    await signup().expect(201);
    const res = await signup().expect(409);
    expect(res.body.success).toBe(false);
  });

  it("rejects weak passwords with 400", async () => {
    const res = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Weak User", email: "weak@example.com", password: "abc" })
      .expect(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });
});

describe("login", () => {
  it("logs in, sets an HttpOnly cookie, and returns the profile", async () => {
    await signup();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@example.com", password: "StrongPassword123" })
      .expect(200);
    const cookie = ((res.headers["set-cookie"] as string[] | undefined) ?? []).find((c) =>
      c.startsWith("access_token="),
    );
    expect(cookie).toBeTruthy();
    expect(cookie).toContain("HttpOnly");
    expect(res.body.data.user.email).toBe("test@example.com");
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  it("rejects a wrong password with the generic 401 message", async () => {
    await signup();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@example.com", password: "WrongPassword123" })
      .expect(401);
    expect(res.body.message).toBe("Invalid email or password");
  });

  it("rejects an unknown email with the same generic 401 message", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ghost@example.com", password: "StrongPassword123" })
      .expect(401);
    expect(res.body.message).toBe("Invalid email or password");
  });
});

describe("protected routes", () => {
  it("rejects /api/auth/me without a token", async () => {
    const res = await request(app).get("/api/auth/me").expect(401);
    expect(res.body.success).toBe(false);
  });

  it("accepts a valid Bearer token on /api/auth/me", async () => {
    const token = await loginAndGetToken();
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.data.user.email).toBe("test@example.com");
  });

  it("accepts the HttpOnly cookie on /api/auth/me", async () => {
    const token = await loginAndGetToken();
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `access_token=${token}`)
      .expect(200);
    expect(res.body.data.user.id).toBeTruthy();
  });

  it("revokes the session on logout and rejects the token afterwards", async () => {
    const token = await loginAndGetToken();
    await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(401);
  });
});
