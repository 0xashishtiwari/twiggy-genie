import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import jwt from "jsonwebtoken";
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
      id: "R001",
      name: "Chaat Hub 1",
      city: "Bengaluru",
      cuisine: "South Indian",
      description: "South Indian favourites in Bengaluru, cooked fresh.",
      lat: 13.04221,
      lng: 77.61355,
      rating: 4.7,
      openHours: "10:00-23:00",
      isOpen: true,
      priceBand: 2,
    },
    {
      id: "R002",
      name: "Dosa Express 2",
      city: "Bengaluru",
      cuisine: "South Indian",
      description: "South Indian favourites in Bengaluru, cooked fresh.",
      lat: 13.05,
      lng: 77.62,
      rating: 4.2,
      openHours: "10:00-23:00",
      isOpen: true,
      priceBand: 1,
    },
    {
      id: "R003",
      name: "Biryani House 3",
      city: "Hyderabad",
      cuisine: "Biryani",
      description: "Biryani favourites in Hyderabad, cooked fresh.",
      lat: 17.38,
      lng: 78.48,
      rating: 4.9,
      openHours: "18:00-02:00",
      isOpen: false,
      priceBand: 3,
    },
  );
  fake.__dishes.push(
    {
      id: "D0001",
      restaurantId: "R001",
      name: "Mysore Masala Dosa",
      vegType: "VEG",
      jainFriendly: true,
      spiceLevel: 4,
      allergens: [],
      price: new Prisma.Decimal(343),
      prepMinutes: 10,
      rating: 4.1,
    },
    {
      id: "D0002",
      restaurantId: "R001",
      name: "Chettinad Chicken",
      vegType: "NONVEG",
      jainFriendly: false,
      spiceLevel: 3,
      allergens: ["peanut"],
      price: new Prisma.Decimal(286),
      prepMinutes: 18,
      rating: 3.3,
    },
    {
      id: "D0003",
      restaurantId: "R001",
      name: "Rava Upma",
      vegType: "VEG",
      jainFriendly: true,
      spiceLevel: 1,
      allergens: ["gluten", "tree_nut"],
      price: new Prisma.Decimal(199),
      prepMinutes: 10,
      rating: 4.6,
    },
    {
      id: "D0004",
      restaurantId: "R002",
      name: "Paneer Dosa",
      vegType: "VEG",
      jainFriendly: false,
      spiceLevel: 2,
      allergens: ["dairy"],
      price: new Prisma.Decimal(249),
      prepMinutes: 12,
      rating: 4.4,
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
    .send({ name: "MCP Tester", email, password: "StrongPassword123" })
    .expect(201);
  const loginRes = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "StrongPassword123" })
    .expect(200);
  const cookie = (
    (loginRes.headers["set-cookie"] as string[] | undefined) ?? []
  ).find((c) => c.startsWith("access_token="));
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
  const profile = getFake().__profiles.find(
    (p: { userId: string }) => p.userId === userId,
  );
  if (!profile) throw new Error("profile not seeded");
  Object.assign(profile, patch);
}

/* ------------------------------------------------------------------ */
/* Raw MCP-over-HTTP helpers (Streamable HTTP, SSE responses).         */
/* ------------------------------------------------------------------ */

interface JsonRpcMessage {
  id?: number | string | null;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

interface McpHttpResult {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  message: JsonRpcMessage | null;
}

function parseMessage(text: string, body: unknown): JsonRpcMessage | null {
  if (body !== null && typeof body === "object" && "jsonrpc" in body) {
    return body as JsonRpcMessage;
  }
  const dataLines = text
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).trim())
    .filter(Boolean);
  const parsed = dataLines
    .map((line) => {
      try {
        return JSON.parse(line) as JsonRpcMessage;
      } catch {
        return null;
      }
    })
    .filter((msg): msg is JsonRpcMessage => msg !== null);
  return parsed[parsed.length - 1] ?? null;
}

async function mcpPost(
  token: string | undefined,
  payload: object,
  sessionId?: string,
): Promise<McpHttpResult> {
  let req = request(app)
    .post("/mcp")
    .set("Accept", "application/json, text/event-stream")
    .set("Content-Type", "application/json");
  if (token !== undefined) req = req.set("Authorization", `Bearer ${token}`);
  if (sessionId !== undefined) req = req.set("mcp-session-id", sessionId);
  const res = await req.send(payload);
  return {
    status: res.status,
    headers: res.headers,
    message: parseMessage(res.text ?? "", res.body as unknown),
  };
}

const initializePayload = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "twiggy-mcp-test", version: "0.1.0" },
  },
};

async function initializeSession(token: string): Promise<string> {
  const res = await mcpPost(token, initializePayload);
  expect(res.status).toBe(200);
  const sessionId = res.headers["mcp-session-id"];
  expect(typeof sessionId).toBe("string");
  const notified = await mcpPost(
    token,
    { jsonrpc: "2.0", method: "notifications/initialized" },
    sessionId as string,
  );
  expect(notified.status).toBe(202);
  return sessionId as string;
}

let nextId = 100;
async function rpc(
  token: string,
  sessionId: string,
  method: string,
  params: Record<string, unknown>,
): Promise<JsonRpcMessage> {
  nextId += 1;
  const res = await mcpPost(
    token,
    { jsonrpc: "2.0", id: nextId, method, params },
    sessionId,
  );
  expect(res.status).toBe(200);
  if (!res.message) throw new Error(`Empty MCP response for ${method}`);
  return res.message;
}

interface ToolResultData {
  content?: { type: string; text?: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

function toolResult(message: JsonRpcMessage): ToolResultData {
  if (message.error) {
    throw new Error(`JSON-RPC error: ${message.error.message}`);
  }
  return message.result as ToolResultData;
}

async function callTool(
  token: string,
  sessionId: string,
  name: string,
  args: Record<string, unknown> = {},
): Promise<ToolResultData> {
  const message = await rpc(token, sessionId, "tools/call", {
    name,
    arguments: args,
  });
  return toolResult(message);
}

function expectToolOk(result: ToolResultData): Record<string, unknown> {
  expect(result.isError).not.toBe(true);
  expect(result.structuredContent).toBeDefined();
  const text = result.content?.[0]?.text ?? "";
  expect(text.length).toBeGreaterThan(0);
  return result.structuredContent ?? {};
}

/** Accepts a tool-level isError result or a protocol validation error. */
function expectToolFailure(message: JsonRpcMessage, needle?: string): void {
  const result = message.result as ToolResultData | undefined;
  const text = result?.content?.[0]?.text ?? "";
  const failed = message.error !== undefined || result?.isError === true;
  expect(failed).toBe(true);
  if (needle !== undefined) {
    expect(`${message.error?.message ?? ""} ${text}`).toContain(needle);
  }
}

async function addDish(
  token: string,
  sessionId: string,
  dishId: string,
  quantity = 1,
): Promise<Record<string, unknown>> {
  return expectToolOk(
    await callTool(token, sessionId, "add_to_cart", { dishId, quantity }),
  );
}

async function previewOk(
  token: string,
  sessionId: string,
): Promise<Record<string, unknown>> {
  return expectToolOk(await callTool(token, sessionId, "preview_order"));
}

async function placeOrderViaMcp(
  token: string,
  dishId: string,
  quantity = 1,
): Promise<Record<string, unknown>> {
  const sessionId = await initializeSession(token);
  await addDish(token, sessionId, dishId, quantity);
  const preview = await previewOk(token, sessionId);
  const placed = expectToolOk(
    await callTool(token, sessionId, "place_order", {
      confirmationId: preview["confirmationId"],
      highValueConfirmed: preview["requiresAdditionalConfirmation"] === true,
    }),
  );
  return placed;
}

/* ------------------------------------------------------------------ */

describe("POST /mcp authentication", () => {
  it("rejects requests without an Authorization header", async () => {
    const res = await mcpPost(undefined, initializePayload);
    expect(res.status).toBe(401);
  });

  it("rejects an invalid bearer token", async () => {
    const res = await mcpPost("not-a-real-token", initializePayload);
    expect(res.status).toBe(401);
  });

  it("rejects an expired JWT", async () => {
    const expired = jwt.sign(
      { sub: randomUUID(), sid: randomUUID(), type: "access" },
      "test-secret-with-at-least-32-characters",
      { expiresIn: -60 },
    );
    const res = await mcpPost(expired, initializePayload);
    expect(res.status).toBe(401);
  });

  it("rejects an expired evaluation token session", async () => {
    const res = await request(app)
      .post("/api/eval/token")
      .send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 500 })
      .expect(201);
    getFake().__sessions[0].expiresAt = new Date(Date.now() - 1000);
    const mcpRes = await mcpPost(res.body.token as string, initializePayload);
    expect(mcpRes.status).toBe(401);
  });

  it("accepts a valid JWT and a valid evaluation token", async () => {
    const { token } = await createUser("valid-jwt@example.com");
    const jwtRes = await mcpPost(token, initializePayload);
    expect(jwtRes.status).toBe(200);
    expect(jwtRes.headers["mcp-session-id"]).toBeDefined();
    const result = jwtRes.message?.result as
      { serverInfo?: { name: string }; protocolVersion?: string } | undefined;
    expect(result?.serverInfo?.name).toBe("twiggy-genie-mcp");
    expect(typeof result?.protocolVersion).toBe("string");

    const evalRes = await request(app)
      .post("/api/eval/token")
      .send({ diet: "nonveg", allergens: [], city: "Bengaluru", budget: 500 })
      .expect(201);
    const evalInit = await mcpPost(
      evalRes.body.token as string,
      initializePayload,
    );
    expect(evalInit.status).toBe(200);
  });

  it("refuses a session ID presented by a different user", async () => {
    const owner = await createUser("session-owner@example.com");
    const intruder = await createUser("session-intruder@example.com");
    const ownerSession = await initializeSession(owner.token);
    const res = await mcpPost(
      intruder.token,
      { jsonrpc: "2.0", id: 42, method: "tools/list", params: {} },
      ownerSession,
    );
    expect(res.status).toBe(404);
  });

  it("requires auth and a session for GET /mcp", async () => {
    await request(app).get("/mcp").expect(401);
    const { token } = await createUser("get-stream@example.com");
    await request(app)
      .get("/mcp")
      .set("Authorization", `Bearer ${token}`)
      .set("Accept", "application/json, text/event-stream")
      .expect(400);
  });
});

describe("MCP tool registration", () => {
  it("lists exactly the ten commerce tools with schemas and descriptions", async () => {
    const { token } = await createUser("list-tools@example.com");
    const sessionId = await initializeSession(token);
    const message = await rpc(token, sessionId, "tools/list", {});
    const result = message.result as
      | {
          tools: {
            name: string;
            description?: string;
            inputSchema: {
              properties?: Record<string, unknown>;
              required?: string[];
            };
          }[];
        }
      | undefined;
    const tools = result?.tools ?? [];
    expect(tools.map((t) => t.name).sort()).toEqual([
      "add_to_cart",
      "cancel_order",
      "get_menu",
      "list_orders",
      "place_order",
      "preview_order",
      "search_restaurants",
      "track_order",
      "update_preferences",
      "view_cart",
    ]);
    for (const tool of tools) {
      expect(tool.description?.length).toBeGreaterThan(20);
      expect(tool.inputSchema).toBeDefined();
    }
    const byName = new Map(tools.map((t) => [t.name, t]));
    expect(
      Object.keys(
        byName.get("search_restaurants")!.inputSchema.properties ?? {},
      ),
    ).toEqual(
      expect.arrayContaining([
        "city",
        "query",
        "cuisine",
        "minRating",
        "maxPrice",
        "vegFriendly",
      ]),
    );
    expect(
      Object.keys(byName.get("get_menu")!.inputSchema.properties ?? {}),
    ).toEqual(
      expect.arrayContaining([
        "restaurantId",
        "search",
        "vegType",
        "jainFriendly",
        "excludeAllergens",
        "sortBy",
      ]),
    );
    expect(byName.get("place_order")!.inputSchema.required).toContain(
      "confirmationId",
    );
    // No tool accepts a userId argument.
    for (const tool of tools) {
      expect(Object.keys(tool.inputSchema.properties ?? {})).not.toContain(
        "userId",
      );
    }
  });
});

describe("search_restaurants and get_menu tools", () => {
  it("searches by city, query, rating, menu price and vegetarian dishes", async () => {
    const { token } = await createUser("search@example.com");
    const sessionId = await initializeSession(token);
    const idsOf = async (args: Record<string, unknown>) => {
      const structured = expectToolOk(
        await callTool(token, sessionId, "search_restaurants", args),
      );
      return (structured["items"] as { id: string }[]).map((r) => r.id);
    };

    expect(await idsOf({ city: "Bengaluru" })).toEqual(["R001", "R002"]);
    expect(await idsOf({ city: "Bengaluru", query: "chaat" })).toEqual([
      "R001",
    ]);
    expect(await idsOf({ minRating: 4.8 })).toEqual(["R003"]);
    // Only R001 has a dish at or below ₹200 (D0003 at ₹199).
    expect(await idsOf({ city: "Bengaluru", maxPrice: 200 })).toEqual(["R001"]);
    expect(
      await idsOf({ city: "Bengaluru", vegFriendly: true, maxPrice: 200 }),
    ).toEqual(["R001"]);
  });

  it("fetches and filters a menu, including search, allergens and sorting", async () => {
    const { token } = await createUser("menu@example.com");
    const sessionId = await initializeSession(token);
    const dishIds = async (args: Record<string, unknown>) => {
      const structured = expectToolOk(
        await callTool(token, sessionId, "get_menu", args),
      );
      return (structured["items"] as { id: string }[]).map((d) => d.id);
    };

    expect(await dishIds({ restaurantId: "R001" })).toHaveLength(3);
    expect(
      (await dishIds({ restaurantId: "R001", vegType: "veg" })).sort(),
    ).toEqual(["D0001", "D0003"]);
    expect(await dishIds({ restaurantId: "R001", search: "dosa" })).toEqual([
      "D0001",
    ]);
    expect(
      await dishIds({ restaurantId: "R001", jainFriendly: true }),
    ).toHaveLength(2);
    const noGluten = await dishIds({
      restaurantId: "R001",
      excludeAllergens: ["gluten"],
    });
    expect(noGluten).not.toContain("D0003");
    expect(
      await dishIds({ restaurantId: "R001", sortBy: "price_asc" }),
    ).toEqual(["D0003", "D0002", "D0001"]);

    const missing = await rpc(token, sessionId, "tools/call", {
      name: "get_menu",
      arguments: { restaurantId: "R999" },
    });
    expectToolFailure(missing, "Restaurant not found");
  });
});

describe("cart tools", () => {
  it("adds items and shows the authenticated user's cart", async () => {
    const { token } = await createUser("cart@example.com");
    const sessionId = await initializeSession(token);

    const cart = await addDish(token, sessionId, "D0001", 2);
    expect(cart["subtotal"]).toBe(686);
    expect(cart["totalItemCount"]).toBe(2);

    const viewed = expectToolOk(await callTool(token, sessionId, "view_cart"));
    expect(viewed["subtotal"]).toBe(686);
    const restaurant = viewed["restaurant"] as { id: string };
    expect(restaurant.id).toBe("R001");
    const items = viewed["items"] as { dishId: string; quantity: number }[];
    expect(items).toEqual([
      expect.objectContaining({ dishId: "D0001", quantity: 2, unitPrice: 343 }),
    ]);
  });

  it("keeps carts isolated per user", async () => {
    const a = await createUser("cart-a@example.com");
    const b = await createUser("cart-b@example.com");
    const sessionA = await initializeSession(a.token);
    const sessionB = await initializeSession(b.token);

    await addDish(a.token, sessionA, "D0001");
    const bCart = expectToolOk(await callTool(b.token, sessionB, "view_cart"));
    expect(bCart["items"]).toEqual([]);
    expect(bCart["subtotal"]).toBe(0);

    // B can still add the same dish to B's own cart.
    const bAdded = await addDish(b.token, sessionB, "D0001");
    expect(bAdded["totalItemCount"]).toBe(1);
  });

  it("rejects dishes from a second restaurant", async () => {
    const { token } = await createUser("mixed@example.com");
    const sessionId = await initializeSession(token);
    await addDish(token, sessionId, "D0001");
    const message = await rpc(token, sessionId, "tools/call", {
      name: "add_to_cart",
      arguments: { dishId: "D0004", quantity: 1 },
    });
    expectToolFailure(message, "another restaurant");
  });

  it("rechecks diet and allergens from the user profile", async () => {
    const { token, userId } = await createUser("diet@example.com");
    const sessionId = await initializeSession(token);

    setProfile(userId, { diet: "VEG" });
    const vegReject = await rpc(token, sessionId, "tools/call", {
      name: "add_to_cart",
      arguments: { dishId: "D0002", quantity: 1 },
    });
    expectToolFailure(vegReject, "vegetarian");

    setProfile(userId, { diet: "NONVEG", allergens: ["peanut"] });
    const allergenReject = await rpc(token, sessionId, "tools/call", {
      name: "add_to_cart",
      arguments: { dishId: "D0002", quantity: 1 },
    });
    expectToolFailure(allergenReject, "peanut");
  });

  it("rejects invalid quantities and unknown dishes", async () => {
    const { token } = await createUser("invalid-cart@example.com");
    const sessionId = await initializeSession(token);

    for (const args of [
      { dishId: "D0001", quantity: 0 },
      { dishId: "D0001", quantity: 21 },
      { quantity: 1 },
    ]) {
      const message = await rpc(token, sessionId, "tools/call", {
        name: "add_to_cart",
        arguments: args,
      });
      expectToolFailure(message);
    }

    const unknownDish = await rpc(token, sessionId, "tools/call", {
      name: "add_to_cart",
      arguments: { dishId: "D9999", quantity: 1 },
    });
    expectToolFailure(unknownDish, "Dish not found");
  });
});

describe("preview_order and place_order tools", () => {
  it("previews totals and places an order, checking out the cart", async () => {
    const { token } = await createUser("flow@example.com");
    const sessionId = await initializeSession(token);
    await addDish(token, sessionId, "D0001", 2);

    const preview = await previewOk(token, sessionId);
    expect(preview["subtotal"]).toBe(686);
    expect(preview["deliveryFee"]).toBe(0);
    expect(preview["total"]).toBe(686);
    expect(preview["requiresAdditionalConfirmation"]).toBe(false);
    expect(typeof preview["confirmationId"]).toBe("string");

    const placed = expectToolOk(
      await callTool(token, sessionId, "place_order", {
        confirmationId: preview["confirmationId"],
      }),
    );
    expect(placed["status"]).toBe("PLACED");
    expect(placed["total"]).toBe(686);
    expect(placed["id"]).toBeDefined();

    const cart = expectToolOk(await callTool(token, sessionId, "view_cart"));
    expect(cart["items"]).toEqual([]);
  });

  it("previews and places with a derived delivery point when the profile has no address", async () => {
    const { token, userId } = await createUser("noaddr-mcp@example.com");
    setProfile(userId, {
      deliveryAddress: null,
      latitude: null,
      longitude: null,
    });
    const sessionId = await initializeSession(token);
    await addDish(token, sessionId, "D0001");

    const preview = await previewOk(token, sessionId);
    expect(String(preview["deliveryAddress"])).toContain("Bengaluru");

    const placed = expectToolOk(
      await callTool(token, sessionId, "place_order", {
        confirmationId: preview["confirmationId"],
      }),
    );
    expect(placed["status"]).toBe("PLACED");
    expect(String(placed["deliveryAddress"])).toContain("Bengaluru");
  });

  it("rejects previewing an empty cart", async () => {
    const { token } = await createUser("empty-preview@example.com");
    const sessionId = await initializeSession(token);
    const message = await rpc(token, sessionId, "tools/call", {
      name: "preview_order",
      arguments: {},
    });
    expectToolFailure(message, "empty");
  });

  it("prevents duplicate placement from the same confirmation", async () => {
    const { token } = await createUser("duplicate@example.com");
    const sessionId = await initializeSession(token);
    await addDish(token, sessionId, "D0001");
    const preview = await previewOk(token, sessionId);
    const args = { confirmationId: preview["confirmationId"] };

    expectToolOk(await callTool(token, sessionId, "place_order", args));
    const replay = await rpc(token, sessionId, "tools/call", {
      name: "place_order",
      arguments: args,
    });
    expectToolFailure(replay, "already used");
    expect(getFake().__orders).toHaveLength(1);
  });

  it("rejects a confirmation after the cart changed", async () => {
    const { token } = await createUser("changed-cart@example.com");
    const sessionId = await initializeSession(token);
    await addDish(token, sessionId, "D0001");
    const preview = await previewOk(token, sessionId);

    await addDish(token, sessionId, "D0003");
    const message = await rpc(token, sessionId, "tools/call", {
      name: "place_order",
      arguments: { confirmationId: preview["confirmationId"] },
    });
    expectToolFailure(message, "changed since preview");
    expect(getFake().__orders).toHaveLength(0);
  });

  it("rejects an expired confirmation", async () => {
    const { token } = await createUser("expired-confirmation@example.com");
    const sessionId = await initializeSession(token);
    await addDish(token, sessionId, "D0001");
    const preview = await previewOk(token, sessionId);
    getFake().__orderConfirmations[0].expiresAt = new Date(Date.now() - 1000);

    const message = await rpc(token, sessionId, "tools/call", {
      name: "place_order",
      arguments: { confirmationId: preview["confirmationId"] },
    });
    expectToolFailure(message, "expired");
  });

  it("rejects another user's confirmation", async () => {
    const owner = await createUser("conf-owner@example.com");
    const intruder = await createUser("conf-intruder@example.com");
    const ownerSession = await initializeSession(owner.token);
    await addDish(owner.token, ownerSession, "D0001");
    const preview = await previewOk(owner.token, ownerSession);

    const intruderSession = await initializeSession(intruder.token);
    const message = await rpc(intruder.token, intruderSession, "tools/call", {
      name: "place_order",
      arguments: { confirmationId: preview["confirmationId"] },
    });
    expectToolFailure(message, "not found");
    expect(getFake().__orders).toHaveLength(0);
  });

  it("requires explicit approval above ₹2,000 before placing", async () => {
    const { token } = await createUser("high-value@example.com");
    const sessionId = await initializeSession(token);
    await addDish(token, sessionId, "D0001", 6);
    const preview = await previewOk(token, sessionId);
    expect(preview["total"]).toBe(2058);
    expect(preview["requiresAdditionalConfirmation"]).toBe(true);
    const confirmationId = preview["confirmationId"];

    const denied = await rpc(token, sessionId, "tools/call", {
      name: "place_order",
      arguments: { confirmationId },
    });
    expectToolFailure(denied, "₹2,000");
    // The denied attempt does not consume the confirmation.
    expect(getFake().__orderConfirmations[0].usedAt).toBeNull();
    expect(getFake().__orders).toHaveLength(0);

    const placed = expectToolOk(
      await callTool(token, sessionId, "place_order", {
        confirmationId,
        highValueConfirmed: true,
      }),
    );
    expect(placed["total"]).toBe(2058);
    expect(
      getFake().__orderConfirmations[0].highValueConfirmedAt,
    ).not.toBeNull();
  });
});

describe("track_order and cancel_order tools", () => {
  it("tracks the owner's order with items and history", async () => {
    const { token } = await createUser("track@example.com");
    const placed = await placeOrderViaMcp(token, "D0001", 2);
    const orderId = placed["id"] as string;
    const sessionId = await initializeSession(token);

    const tracked = expectToolOk(
      await callTool(token, sessionId, "track_order", { orderId }),
    );
    expect(tracked["status"]).toBe("PLACED");
    expect(tracked["total"]).toBe(686);
    expect(tracked["cancellable"]).toBe(true);
    const items = tracked["items"] as { dishId: string }[];
    expect(items.map((i) => i.dishId)).toEqual(["D0001"]);
    const history = tracked["history"] as { newStatus: string }[];
    expect(history[0]?.newStatus).toBe("PLACED");
  });

  it("does not reveal another user's order", async () => {
    const owner = await createUser("track-owner@example.com");
    const intruder = await createUser("track-intruder@example.com");
    const placed = await placeOrderViaMcp(owner.token, "D0001");
    const orderId = placed["id"] as string;

    const intruderSession = await initializeSession(intruder.token);
    const stolen = await rpc(intruder.token, intruderSession, "tools/call", {
      name: "track_order",
      arguments: { orderId },
    });
    expectToolFailure(stolen, "not found");

    const missing = await rpc(intruder.token, intruderSession, "tools/call", {
      name: "track_order",
      arguments: { orderId: randomUUID() },
    });
    expectToolFailure(missing, "not found");
  });

  it("cancels an eligible order and is idempotent", async () => {
    const { token } = await createUser("cancel@example.com");
    const placed = await placeOrderViaMcp(token, "D0001");
    const orderId = placed["id"] as string;
    const sessionId = await initializeSession(token);

    const cancelled = expectToolOk(
      await callTool(token, sessionId, "cancel_order", {
        orderId,
        reason: "Ordered by mistake",
      }),
    );
    expect(cancelled["status"]).toBe("CANCELLED");
    expect(cancelled["cancellationReason"]).toBe("Ordered by mistake");

    const again = expectToolOk(
      await callTool(token, sessionId, "cancel_order", { orderId }),
    );
    expect(again["status"]).toBe("CANCELLED");
  });

  it("rejects cancelling an order already in preparation", async () => {
    const { token } = await createUser("cancel-late@example.com");
    const placed = await placeOrderViaMcp(token, "D0001");
    const orderId = placed["id"] as string;
    getFake().__orders[0].status = "PREPARING";
    const sessionId = await initializeSession(token);

    const message = await rpc(token, sessionId, "tools/call", {
      name: "cancel_order",
      arguments: { orderId },
    });
    expectToolFailure(message, "can no longer be cancelled");
  });

  it("rejects malformed order IDs", async () => {
    const { token } = await createUser("bad-order-id@example.com");
    const sessionId = await initializeSession(token);
    const message = await rpc(token, sessionId, "tools/call", {
      name: "track_order",
      arguments: { orderId: "not-a-uuid" },
    });
    expectToolFailure(message);
  });
});
