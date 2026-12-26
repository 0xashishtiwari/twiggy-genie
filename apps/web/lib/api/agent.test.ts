import { afterEach, describe, expect, it, vi } from "vitest";
import { streamAgentChat, toAgentEvent, type AgentServerEvent } from "./agent";

afterEach(() => {
  vi.unstubAllGlobals();
});

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

describe("streamAgentChat", () => {
  it("parses events split across network chunks and reports completion", async () => {
    const events: AgentServerEvent[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse([
          'event: message_start\ndata: {"type":"message_start","threadId":"t-1"}\n\n',
          'event: tool_start\ndata: {"type":"tool_start","tool":"get_',
          'menu"}\n\nevent: message_complete\ndata: {"type":"message_complete","threadId":"t-1","text":"Done","awaitingApproval":false}\n\n',
        ]),
      ),
    );
    const result = await streamAgentChat(
      { message: "paneer please" },
      (event) => events.push(event),
    );
    expect(result.completed).toBe(true);
    expect(events.map((e) => e.type)).toEqual([
      "message_start",
      "tool_start",
      "message_complete",
    ]);
  });

  it("reports incomplete when the stream ends without message_complete", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse([
          'event: status\ndata: {"type":"status","node":"response"}\n\n',
        ]),
      ),
    );
    const result = await streamAgentChat({ message: "hi" }, () => undefined);
    expect(result.completed).toBe(false);
  });

  it("throws a typed error for pre-stream HTTP failures (e.g. 409 awaiting approval)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              success: false,
              message: "This conversation is waiting for checkout approval.",
            }),
            { status: 409, headers: { "content-type": "application/json" } },
          ),
      ),
    );
    await expect(
      streamAgentChat({ message: "again", threadId: "t-1" }, () => undefined),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("sends message and threadId with credentials", async () => {
    const fetchMock = vi.fn(async (_input: unknown, _init?: unknown) =>
      sseResponse([
        'event: message_complete\ndata: {"type":"message_complete","threadId":"t-9","text":"ok","awaitingApproval":false}\n\n',
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);
    await streamAgentChat(
      { message: "hello", threadId: "t-9" },
      () => undefined,
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.credentials).toBe("include");
    expect(JSON.parse(String(init.body))).toEqual({
      message: "hello",
      threadId: "t-9",
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/agent/chat");
  });
});

describe("toAgentEvent", () => {
  it("parses structured recommendations payloads", () => {
    const event = toAgentEvent({
      type: "recommendations",
      data: {
        type: "recommendations",
        dishes: [
          {
            dishId: "D1",
            restaurantId: "R1",
            dishName: "Masala Dosa",
            restaurantName: "Chaat Hub",
            price: 150,
            vegType: "veg",
            jainFriendly: true,
            spiceLevel: 2,
            allergens: [],
            prepMinutes: 10,
            rating: 4.3,
            available: true,
          },
          { bad: true },
        ],
        restaurants: [
          {
            restaurantId: "R1",
            restaurantName: "Chaat Hub",
            city: "Bengaluru",
            cuisine: "South Indian",
            rating: 4.5,
            isAvailable: true,
            priceBand: 2,
          },
        ],
      },
    });
    expect(event.type).toBe("recommendations");
    if (event.type === "recommendations") {
      expect(event.dishes).toHaveLength(1);
      expect(event.dishes?.[0]?.dishName).toBe("Masala Dosa");
      expect(event.restaurants?.[0]?.restaurantName).toBe("Chaat Hub");
    }
  });

  it("passes unknown event types through as unknown_event", () => {
    expect(toAgentEvent({ type: "future_event", data: { x: 1 } })).toEqual({
      type: "unknown_event",
      rawType: "future_event",
      data: { x: 1 },
    });
  });
});
