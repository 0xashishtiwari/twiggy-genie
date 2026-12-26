import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Prisma } from "@prisma/client";
import { MemorySaver } from "@langchain/langgraph";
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
import {
  aggregateAgentMetrics,
  CONVERSATIONAL_CASES,
  datasetCases,
  expectedActionsForDatasetIntent,
  recommendViolations,
  type AgentEvalCaseResult,
} from "../src/modules/agent/agent-evaluation";
import { heuristicExtract } from "../src/modules/agent/nodes/understand-request.node";
import { loadIntents } from "../src/modules/evaluation/evaluation.runner";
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
let server: ReturnType<typeof app.listen>;
let baseUrl: string;

function seedSmallCatalogue(): void {
  const fake = getFake();
  fake.__restaurants.push({
    id: "R001",
    name: "Chaat Hub",
    city: "Bengaluru",
    cuisine: "North Indian",
    description: "Bengaluru kitchen.",
    lat: 13.04,
    lng: 77.61,
    rating: 4.5,
    openHours: "10:00-23:00",
    isOpen: true,
    priceBand: 2,
  });
  fake.__dishes.push({
    id: "D1005",
    restaurantId: "R001",
    name: "Masala Dosa",
    vegType: "VEG",
    jainFriendly: true,
    spiceLevel: 2,
    allergens: [],
    price: new Prisma.Decimal(150),
    prepMinutes: 10,
    rating: 4.3,
  });
}

beforeAll(async () => {
  const appModule = await import("../src/app.js");
  app = appModule.createApp();
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolvePromise) => {
    server.once("listening", resolvePromise);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("evaluation server did not bind");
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
  seedSmallCatalogue();
});

describe("deterministic agent evaluation (no LLM)", () => {
  it("classifies conversational messages with the heuristic extractor", () => {
    expect(heuristicExtract("Hi", false).action).toBe("GENERAL_CONVERSATION");
    expect(heuristicExtract("Who are you?", false).action).toBe(
      "ASSISTANT_IDENTITY",
    );
    expect(heuristicExtract("Thank you", false).action).toBe(
      "GENERAL_CONVERSATION",
    );
    expect(heuristicExtract("dosa", false).action).toBe("FOOD_DISCOVERY");
    expect(heuristicExtract("dosa", false).dishSearch).toBe("dosa");
    expect(heuristicExtract("Show me the menu", false).action).toBe(
      "MENU_LOOKUP",
    );
    expect(heuristicExtract("Track my order", false).action).toBe(
      "ORDER_TRACKING",
    );
    expect(heuristicExtract("Cancel my order", false).action).toBe(
      "ORDER_CANCELLATION",
    );
    expect(heuristicExtract("Show my cart", false).action).toBe("CART_VIEW");
    expect(heuristicExtract("checkout", false).action).toBe("ORDER_PREVIEW");
    expect(heuristicExtract("I'm vegetarian", false).action).toBe(
      "PREFERENCE_UPDATE",
    );
    expect(heuristicExtract("add kadai paneer", false).dishSearch).toBe(
      "kadai paneer",
    );
    expect(heuristicExtract("jain food, gluten free", false).action).toBe(
      "FOOD_DISCOVERY",
    );
    expect(heuristicExtract("chinese food, allergic to soy", false).action).toBe(
      "FOOD_DISCOVERY",
    );
    expect(heuristicExtract("order from Spice House 7", false).action).toBe(
      "MENU_LOOKUP",
    );
  });

  it("builds cases for all 40 dataset intents with sensible expected actions", () => {
    const intents = loadIntents(
      resolve(__dirname, "../../../dataset/intents.json"),
    );
    expect(intents).toHaveLength(40);
    const cases = datasetCases(intents);
    expect(cases).toHaveLength(40);
    const byDatasetId = new Map(cases.map((c) => [c.datasetIntentId, c]));
    expect(byDatasetId.get(4)?.steps[0]?.expectedActions).toContain(
      "CLARIFICATION",
    );
    expect(byDatasetId.get(6)?.steps[0]?.expectedActions).toContain(
      "MENU_LOOKUP",
    );
    expect(expectedActionsForDatasetIntent(intents[0]!)).toEqual([
      "FOOD_DISCOVERY",
    ]);
    expect(CONVERSATIONAL_CASES.length).toBeGreaterThanOrEqual(12);
  });

  it("aggregates metrics and detects recommendation violations", () => {
    const violation = recommendViolations(
      [{ vegType: "nonveg", jainFriendly: false, allergens: ["Peanut"] }],
      { diet: "veg", allergens: ["peanut"] },
    );
    expect(violation).toEqual({
      dietaryViolation: true,
      allergenViolation: true,
    });

    const results: AgentEvalCaseResult[] = [
      {
        caseId: "a",
        kind: "conversation",
        passed: true,
        steps: [
          {
            caseId: "a",
            stepIndex: 0,
            message: "Hi",
            expectedActions: ["GENERAL_CONVERSATION"],
            actualAction: "GENERAL_CONVERSATION",
            intentCorrect: true,
            recommendationsCount: 0,
            dietaryViolation: false,
            allergenViolation: false,
            hallucinated: false,
            completed: true,
            clarificationCorrect: null,
            latencyMs: 100,
            toolCalls: [],
          },
        ],
      },
      {
        caseId: "b",
        kind: "discovery",
        passed: false,
        steps: [
          {
            caseId: "b",
            stepIndex: 0,
            message: "dosa",
            expectedActions: ["FOOD_DISCOVERY"],
            actualAction: "GENERAL_CONVERSATION",
            intentCorrect: false,
            recommendationsCount: 0,
            dietaryViolation: false,
            allergenViolation: false,
            hallucinated: true,
            completed: true,
            clarificationCorrect: null,
            latencyMs: 300,
            toolCalls: [],
          },
        ],
      },
    ];
    const metrics = aggregateAgentMetrics(results);
    expect(metrics.totalCases).toBe(2);
    expect(metrics.completedCases).toBe(2);
    expect(metrics.intentAccuracy).toBe(0.5);
    expect(metrics.hallucinationRate).toBe(0.5);
    expect(metrics.averageLatencyMs).toBe(200);
  });
});

function readGeminiKey(): string | null {
  if (process.env["GEMINI_API_KEY"]) return process.env["GEMINI_API_KEY"];
  try {
    const text = readFileSync(resolve(__dirname, "../../../.env"), "utf8");
    const line = text.split("\n").find((l) => l.startsWith("GEMINI_API_KEY="));
    return line
      ? line.slice("GEMINI_API_KEY=".length).trim().replace(/^"|"$/g, "") ||
          null
      : null;
  } catch {
    return null;
  }
}

const LIVE_ENABLED =
  process.env["AGENT_EVAL_LIVE"] === "1" && readGeminiKey() !== null;

describe.skipIf(!LIVE_ENABLED)(
  "live agent evaluation (real Gemini, full catalogue)",
  () => {
    it("runs conversational cases plus all 40 dataset intents and writes a report", async () => {
      const datasetRoot = resolve(__dirname, "../../../dataset");
      const { parseDishes, parseRestaurants } =
        await import("../prisma/seed.js");
      const restaurants = parseRestaurants(
        JSON.parse(
          readFileSync(resolve(datasetRoot, "restaurants.json"), "utf8"),
        ) as unknown,
      );
      const dishes = parseDishes(
        JSON.parse(
          readFileSync(resolve(datasetRoot, "dishes.json"), "utf8"),
        ) as unknown,
      );

      getFake().__reset();
      const vegToDb = { veg: "VEG", egg: "EGG", nonveg: "NONVEG" } as const;
      for (const r of restaurants) {
        getFake().__restaurants.push({
          id: r.id,
          name: r.name,
          city: r.city,
          cuisine: r.cuisine,
          description: r.description,
          lat: r.lat,
          lng: r.lng,
          rating: r.rating,
          openHours: r.open_hours,
          isOpen: r.is_open,
          priceBand: r.price_band,
        });
      }
      for (const d of dishes) {
        getFake().__dishes.push({
          id: d.id,
          restaurantId: d.restaurant_id,
          name: d.name,
          vegType: vegToDb[d.veg_type],
          jainFriendly: d.jain_friendly,
          spiceLevel: d.spice_level,
          allergens: d.allergens,
          price: new Prisma.Decimal(d.price),
          prepMinutes: d.prep_minutes,
          rating: d.rating,
        });
      }
      const catalogueDishIds = new Set(dishes.map((d) => d.id));
      const cityCoords = new Map<string, { lat: number; lng: number }>();
      for (const city of new Set(restaurants.map((r) => r.city))) {
        const rows = restaurants.filter((r) => r.city === city);
        cityCoords.set(city, {
          lat: rows.reduce((s, r) => s + r.lat, 0) / rows.length,
          lng: rows.reduce((s, r) => s + r.lng, 0) / rows.length,
        });
      }

      const agentModule = await import("../src/modules/agent/agent.module.js");
      const graphModule = await import("../src/modules/agent/agent.graph.js");
      const mcpClientModule =
        await import("../src/modules/agent/services/mcp-client.service.js");
      const checkpointer = new MemorySaver();
      const graph = graphModule.buildAgentGraph(checkpointer);
      const llm = new agentModule.GeminiAgentLlm(
        readGeminiKey()!,
        process.env["GEMINI_MODEL"] ?? "gemini-3.5-flash-lite",
      );
      const service = await agentModule.createAgentModule({
        llm,
        checkpointer,
        mcpToolsFactory: mcpClientModule.createMcpAdapterToolFactory(
          `${baseUrl}/mcp`,
        ),
      });

      const dietToDbMap: Record<string, string> = {
        veg: "VEG",
        nonveg: "NONVEG",
        jain: "JAIN",
        eggetarian: "EGGETARIAN",
      };

      async function createCaseUser(profile: {
        diet?: string;
        allergens?: string[];
        city?: string;
        budget?: number;
      }) {
        const email = `agent-eval-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
        await request(app)
          .post("/api/auth/signup")
          .send({ name: "Eval User", email, password: "StrongPassword123" })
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
        const city = profile.city ?? "Bengaluru";
        const coords = cityCoords.get(city) ?? { lat: 12.9716, lng: 77.5946 };
        const stored = getFake().__profiles.find(
          (p: { userId: string }) => p.userId === userId,
        )!;
        Object.assign(stored, {
          diet: dietToDbMap[profile.diet ?? "veg"] ?? "VEG",
          allergens: profile.allergens ?? [],
          city,
          deliveryAddress: `Eval delivery point, ${city}`,
          latitude: Math.round(coords.lat * 1e5) / 1e5,
          longitude: Math.round(coords.lng * 1e5) / 1e5,
          defaultBudget: profile.budget ?? 500,
        });
        return { token, userId };
      }

      const intents = loadIntents(resolve(datasetRoot, "intents.json"));
      const allCases = [...CONVERSATIONAL_CASES, ...datasetCases(intents)];
      const caseResults: AgentEvalCaseResult[] = [];

      for (const evalCase of allCases) {
        const user = await createCaseUser(evalCase.profile ?? {});
        const thread = await service.createThread(user.userId, "eval");
        const steps: AgentEvalCaseResult["steps"] = [];

        for (
          let stepIndex = 0;
          stepIndex < evalCase.steps.length;
          stepIndex += 1
        ) {
          const step = evalCase.steps[stepIndex]!;
          const startedAt = Date.now();
          let actualAction: string | null = null;
          let recommendations: {
            vegType: string;
            jainFriendly: boolean;
            allergens: string[];
            dishId: string;
          }[] = [];
          let completed = false;
          let text = "";
          let hallucinated = false;

          if (step.approve) {
            try {
              const approved = await service.approve({
                userId: user.userId,
                token: user.token,
                threadId: thread.id,
                approved: true,
              });
              completed = approved.orderId !== null;
              text = approved.text;
              actualAction = "ORDER_APPROVAL";
            } catch {
              completed = false;
            }
          } else {
            const events: { type: string; [key: string]: unknown }[] = [];
            try {
              const result = await service.chat({
                userId: user.userId,
                token: user.token,
                threadId: thread.id,
                message: step.message,
                emit: (event) => events.push(event),
              });
              text = result.text;
              completed = events.some((e) => e.type === "message_complete");
              const recEvent = events.find((e) => e.type === "recommendations");
              if (recEvent && Array.isArray(recEvent["dishes"])) {
                recommendations = recEvent["dishes"] as typeof recommendations;
              }
              const snapshot = await graph.getState({
                configurable: { thread_id: thread.id },
              });
              actualAction =
                (snapshot.values.intent?.action as string | undefined) ?? null;
              const claimsPlaced =
                /placed successfully|has been placed|order placed/i.test(text);
              hallucinated =
                claimsPlaced &&
                snapshot.values.placedOrderId === null &&
                !snapshot.values.lastOrderId;
            } catch {
              completed = false;
            }
          }

          const unknownDishIds = recommendations.filter(
            (d) => !catalogueDishIds.has(d.dishId),
          );
          if (unknownDishIds.length > 0) hallucinated = true;
          const violations = recommendViolations(recommendations, {
            diet: evalCase.profile?.diet ?? "veg",
            allergens: evalCase.profile?.allergens ?? [],
          });
          const expectsClarification =
            step.expectedActions?.includes("CLARIFICATION") ?? false;
          steps.push({
            caseId: evalCase.id,
            stepIndex,
            message: step.message,
            expectedActions: step.expectedActions ?? [],
            actualAction,
            intentCorrect:
              step.expectedActions === undefined ||
              (actualAction !== null &&
                step.expectedActions.includes(actualAction)),
            recommendationsCount: recommendations.length,
            dietaryViolation: violations.dietaryViolation,
            allergenViolation: violations.allergenViolation,
            hallucinated,
            completed,
            clarificationCorrect: expectsClarification
              ? completed &&
                (actualAction === "CLARIFICATION" ||
                  actualAction === "GENERAL_CONVERSATION")
              : null,
            latencyMs: Date.now() - startedAt,
            toolCalls: [],
          });
        }

        caseResults.push({
          caseId: evalCase.id,
          kind: evalCase.kind,
          passed: steps.every(
            (s) => s.completed && !s.dietaryViolation && !s.allergenViolation,
          ),
          steps,
        });
      }

      const metrics = aggregateAgentMetrics(caseResults);
      const outDir = resolve(
        __dirname,
        "../src/modules/agent/evaluation-results",
      );
      mkdirSync(outDir, { recursive: true });
      const report = {
        generatedAt: new Date().toISOString(),
        metrics,
        cases: caseResults,
      };
      writeFileSync(
        resolve(outDir, "agent-evaluation-results.json"),
        JSON.stringify(report, null, 2),
      );
      const md = [
        "# Agent evaluation report (live Gemini run)",
        "",
        `Generated: ${report.generatedAt}`,
        "",
        "| Metric | Value |",
        "|---|---|",
        `| Cases executed | ${metrics.totalCases} |`,
        `| Conversation completion rate | ${(metrics.conversationCompletionRate * 100).toFixed(1)}% |`,
        `| Intent accuracy | ${(metrics.intentAccuracy * 100).toFixed(1)}% |`,
        `| Search success rate | ${(metrics.searchSuccessRate * 100).toFixed(1)}% |`,
        `| Clarification accuracy | ${metrics.clarificationAccuracy === null ? "n/a" : `${(metrics.clarificationAccuracy * 100).toFixed(1)}%`} |`,
        `| Hallucination rate | ${(metrics.hallucinationRate * 100).toFixed(1)}% |`,
        `| Dietary violations | ${metrics.dietaryViolations} |`,
        `| Allergen violations | ${metrics.allergenViolations} |`,
        `| Average latency (ms) | ${Math.round(metrics.averageLatencyMs)} |`,
        "",
        "Per-case intent outcomes:",
        "",
        ...caseResults.flatMap((c) =>
          c.steps.map(
            (s) =>
              `- ${c.caseId} step ${s.stepIndex}: expected=${s.expectedActions.join("|")} actual=${s.actualAction ?? "none"} correct=${s.intentCorrect} completed=${s.completed} recs=${s.recommendationsCount}`,
          ),
        ),
        "",
      ].join("\n");
      writeFileSync(resolve(outDir, "agent-evaluation-report.md"), md);

      console.log("[agent-eval] metrics", JSON.stringify(metrics));
      expect(metrics.completedCases).toBeGreaterThan(0);
      expect(metrics.dietaryViolations).toBe(0);
      expect(metrics.allergenViolations).toBe(0);
    }, 1_200_000);
  },
);
