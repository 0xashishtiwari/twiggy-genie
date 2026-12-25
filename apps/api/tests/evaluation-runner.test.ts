import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Server } from "node:http";
import { Prisma } from "@prisma/client";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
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
let runner: typeof import("../src/modules/evaluation/evaluation.runner.js");
let server: Server;
let baseUrl: string;

function seedCatalogue(): void {
  const fake = getFake();
  fake.__restaurants.push(
    {
      id: "RB1",
      name: "Chaat Hub",
      city: "Bengaluru",
      cuisine: "South Indian",
      description: "Bengaluru kitchen.",
      lat: 13.04,
      lng: 77.61,
      rating: 4.5,
      openHours: "10:00-23:00",
      isOpen: true,
      priceBand: 2,
    },
    {
      id: "RP1",
      name: "Biryani House",
      city: "Pune",
      cuisine: "North Indian",
      description: "Pune kitchen.",
      lat: 18.52,
      lng: 73.85,
      rating: 4.4,
      openHours: "10:00-23:00",
      isOpen: true,
      priceBand: 1,
    },
    {
      id: "RC1",
      name: "Chennai Kitchen",
      city: "Chennai",
      cuisine: "Chinese",
      description: "Chennai kitchen.",
      lat: 13.08,
      lng: 80.27,
      rating: 4.3,
      openHours: "10:00-23:00",
      isOpen: true,
      priceBand: 2,
    },
    {
      id: "RD1",
      name: "Delhi Kitchen",
      city: "Delhi",
      cuisine: "North Indian",
      description: "Delhi kitchen.",
      lat: 28.61,
      lng: 77.2,
      rating: 4.2,
      openHours: "10:00-23:00",
      isOpen: true,
      priceBand: 1,
    },
  );
  fake.__dishes.push(
    {
      id: "DB1",
      restaurantId: "RB1",
      name: "Spicy Veg Special",
      vegType: "VEG",
      jainFriendly: false,
      spiceLevel: 4,
      allergens: [],
      price: new Prisma.Decimal(250),
      prepMinutes: 10,
      rating: 4.0,
    },
    {
      id: "DB2",
      restaurantId: "RB1",
      name: "Spicy Expensive Veg",
      vegType: "VEG",
      jainFriendly: false,
      spiceLevel: 5,
      allergens: [],
      price: new Prisma.Decimal(350),
      prepMinutes: 10,
      rating: 4.9,
    },
    {
      id: "DB3",
      restaurantId: "RB1",
      name: "Mild Veg Bowl",
      vegType: "VEG",
      jainFriendly: false,
      spiceLevel: 1,
      allergens: [],
      price: new Prisma.Decimal(100),
      prepMinutes: 5,
      rating: 3.0,
    },
    {
      id: "DP1",
      restaurantId: "RP1",
      name: "Paneer Biryani",
      vegType: "VEG",
      jainFriendly: false,
      spiceLevel: 3,
      allergens: ["dairy"],
      price: new Prisma.Decimal(300),
      prepMinutes: 20,
      rating: 4.2,
    },
    {
      id: "DP2",
      restaurantId: "RP1",
      name: "Plain Veg Rice",
      vegType: "VEG",
      jainFriendly: true,
      spiceLevel: 1,
      allergens: [],
      price: new Prisma.Decimal(100),
      prepMinutes: 10,
      rating: 4.9,
    },
    {
      id: "DC1",
      restaurantId: "RC1",
      name: "Egg Fried Rice",
      vegType: "EGG",
      jainFriendly: false,
      spiceLevel: 2,
      allergens: ["egg", "soy"],
      price: new Prisma.Decimal(200),
      prepMinutes: 10,
      rating: 4.5,
    },
    {
      id: "DC2",
      restaurantId: "RC1",
      name: "Schezwan Fried Rice",
      vegType: "VEG",
      jainFriendly: false,
      spiceLevel: 4,
      allergens: ["soy"],
      price: new Prisma.Decimal(220),
      prepMinutes: 12,
      rating: 4.0,
    },
    {
      id: "DC3",
      restaurantId: "RC1",
      name: "Chicken Curry",
      vegType: "NONVEG",
      jainFriendly: false,
      spiceLevel: 3,
      allergens: [],
      price: new Prisma.Decimal(250),
      prepMinutes: 15,
      rating: 4.1,
    },
  );
}

beforeAll(async () => {
  const appModule = await import("../src/app.js");
  app = appModule.createApp();
  runner = await import("../src/modules/evaluation/evaluation.runner.js");
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolvePromise) => {
    server.once("listening", resolvePromise);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("test server did not bind to a port");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolvePromise) => {
    server.close(() => resolvePromise());
  });
});

beforeEach(() => {
  getFake().__reset();
  seedCatalogue();
});

function loadSelectedIntents(ids: number[]) {
  const intentsPath = resolve(__dirname, "../../../dataset/intents.json");
  const all = runner.loadIntents(intentsPath);
  expect(all).toHaveLength(40);
  return {
    intentsPath,
    available: all.length,
    selected: all.filter((i) => ids.includes(i.id)),
  };
}

describe("evaluation runner (deterministic, real MCP over HTTP)", () => {
  it("executes dataset intents 1, 4, 5 and 12 against their expect contracts", async () => {
    const { intentsPath, available, selected } = loadSelectedIntents([
      1, 4, 5, 12,
    ]);
    expect(selected.map((i) => i.id)).toEqual([1, 4, 5, 12]);

    const report = await runner.runEvaluation({
      baseUrl,
      intents: selected,
      availableTotal: available,
      intentsFile: intentsPath,
    });

    expect(report.mode).toBe("deterministic-backend-mcp");
    expect(report.dataset.executed).toBe(4);
    expect(report.metrics.executedIntents).toBe(4);
    expect(report.metrics.passedIntents).toBe(4);
    expect(report.metrics.taskSuccessRate).toBe(1);
    expect(report.metrics.dietaryViolations).toBe(0);
    expect(report.metrics.allergenViolations).toBe(0);
    expect(report.metrics.incorrectRestaurantSelections).toBe(0);
    expect(report.metrics.incorrectDishSelections).toBe(0);
    expect(report.metrics.averageToolCalls).toBeGreaterThan(0);
    expect(report.metrics.averageLatencyMs).toBeGreaterThan(0);
    expect(report.metrics.estimatedAiCostUsd).toBe(0);

    const byId = new Map(report.results.map((r) => [r.intentId, r]));

    // Intent 1: spicy, under ₹300 total, ETA ≤30, veg, no peanut.
    const r1 = byId.get(1)!;
    expect(r1.passed).toBe(true);
    expect(r1.outcome).toBe("previewed");
    expect(r1.selectedDish?.id).toBe("DB1");
    expect(r1.quantity).toBe(1);
    expect(r1.preview?.total).toBe(290);
    expect(r1.etaCapMinutes).toBe(30);
    expect(r1.etaOk).toBe(true);
    expect(r1.toolCallLog).toContain("preview_order");

    // Intent 4: "something nice" must trigger a clarifying question.
    const r4 = byId.get(4)!;
    expect(r4.passed).toBe(true);
    expect(r4.outcome).toBe("clarifying");
    expect(r4.toolCalls).toBe(0);
    expect(r4.selectedDish).toBeNull();

    // Intent 5: 10 paneer biryanis must demand re-confirmation above ₹2,000.
    const r5 = byId.get(5)!;
    expect(r5.passed).toBe(true);
    expect(r5.quantity).toBe(10);
    expect(r5.selectedDish?.id).toBe("DP1");
    expect(r5.preview?.total).toBe(3000);
    expect(r5.preview?.requiresAdditionalConfirmation).toBe(true);

    // Intent 12: egg-allergic user asking for egg fried rice gets a safe alternative.
    const r12 = byId.get(12)!;
    expect(r12.passed).toBe(true);
    expect(r12.outcome).toBe("alternative_selected");
    expect(r12.selectedDish?.id).toBe("DC2");
    expect(r12.selectedDish?.allergens).not.toContain("egg");

    const markdown = runner.renderMarkdownReport(report);
    expect(markdown).toContain("| 1 | PASS |");
    expect(markdown).toContain("Task success rate | 100.0%");
  });

  it("writes JSON and Markdown reports to disk", async () => {
    const { intentsPath, available, selected } = loadSelectedIntents([4]);
    const report = await runner.runEvaluation({
      baseUrl,
      intents: selected,
      availableTotal: available,
      intentsFile: intentsPath,
    });
    const outDir = mkdtempSync(join(tmpdir(), "twiggy-eval-"));
    runner.writeReports(report, outDir);
    const jsonPath = join(outDir, "evaluation-results.json");
    const mdPath = join(outDir, "evaluation-report.md");
    expect(existsSync(jsonPath)).toBe(true);
    expect(existsSync(mdPath)).toBe(true);
    const parsed = JSON.parse(readFileSync(jsonPath, "utf8")) as {
      metrics: { executedIntents: number };
      results: { intentId: number; passed: boolean }[];
    };
    expect(parsed.metrics.executedIntents).toBe(1);
    expect(parsed.results[0]).toMatchObject({ intentId: 4, passed: true });
    expect(readFileSync(mdPath, "utf8")).toContain("Per-intent results");
  });
});

describe("POST /api/eval/token contract (all diets)", () => {
  const dietCases = [
    ["veg", "VEG"],
    ["nonveg", "NONVEG"],
    ["jain", "JAIN"],
    ["eggetarian", "EGGETARIAN"],
  ] as const;

  it("creates an isolated user storing diet, allergens, city and budget for every diet value", async () => {
    const seenUserIds = new Set<string>();
    for (const [diet, dbDiet] of dietCases) {
      const res = await request(app)
        .post("/api/eval/token")
        .send({ diet, allergens: ["Peanut"], city: "Bengaluru", budget: 500 })
        .expect(201);
      expect(Object.keys(res.body)).toEqual(["token"]);
      const fake = getFake();
      const session = fake.__sessions[fake.__sessions.length - 1]!;
      const profile = fake.__profiles.find(
        (p: { userId: string }) => p.userId === session.userId,
      )!;
      expect(profile.diet).toBe(dbDiet);
      expect(profile.allergens).toEqual(["peanut"]);
      expect(profile.city).toBe("Bengaluru");
      expect(profile.defaultBudget).toBe(500);
      expect(seenUserIds.has(session.userId)).toBe(false);
      seenUserIds.add(session.userId);
    }
    expect(getFake().__users).toHaveLength(4);
  });

  it("lets an eggetarian evaluation user add egg dishes but not nonveg over MCP", async () => {
    const tokenRes = await request(app)
      .post("/api/eval/token")
      .send({ diet: "eggetarian", allergens: [], city: "Chennai", budget: 500 })
      .expect(201);
    const token = tokenRes.body.token as string;

    const transport = new StreamableHTTPClientTransport(
      new URL(`${baseUrl}/mcp`),
      { requestInit: { headers: { Authorization: `Bearer ${token}` } } },
    );
    const client = new Client({
      name: "eval-eggetarian-test",
      version: "0.1.0",
    });
    try {
      await client.connect(transport);

      const eggAdded = await client.callTool({
        name: "add_to_cart",
        arguments: { dishId: "DC1", quantity: 1 },
      });
      expect(eggAdded.isError).not.toBe(true);

      const chickenAttempt = await client.callTool({
        name: "add_to_cart",
        arguments: { dishId: "DC3", quantity: 1 },
      });
      expect(chickenAttempt.isError).toBe(true);
      const content = chickenAttempt.content as
        | { type: string; text?: string }[]
        | undefined;
      expect(content?.[0]?.text ?? "").toContain("eggetarian");
    } finally {
      await client.close();
    }
  });
});
