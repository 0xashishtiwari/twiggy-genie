import { describe, expect, it } from "vitest";
import { SseParser } from "./sse-parser";

describe("SseParser", () => {
  it("parses multiple events arriving in one chunk", () => {
    const parser = new SseParser();
    const events = parser.push(
      'event: message_start\ndata: {"type":"message_start","threadId":"t1"}\n\n' +
        'event: tool_start\ndata: {"type":"tool_start","tool":"get_menu"}\n\n',
    );
    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({
      type: "message_start",
      data: { type: "message_start", threadId: "t1" },
    });
    expect(events[1]?.type).toBe("tool_start");
  });

  it("handles partial JSON split across chunks", () => {
    const parser = new SseParser();
    expect(parser.push('event: status\ndata: {"type":"sta')).toEqual([]);
    expect(parser.push('tus","node":"approval"}\n\n')).toEqual([
      { type: "status", data: { type: "status", node: "approval" } },
    ]);
  });

  it("handles CRLF framing and comment keep-alives", () => {
    const parser = new SseParser();
    const events = parser.push(
      ': keep-alive\r\nevent: error\r\ndata: {"type":"error","message":"boom"}\r\n\r\n',
    );
    expect(events).toEqual([
      { type: "error", data: { type: "error", message: "boom" } },
    ]);
  });

  it("defaults the event type to message and keeps raw non-JSON data", () => {
    const parser = new SseParser();
    expect(parser.push("data: hello\n\n")).toEqual([
      { type: "message", data: "hello" },
    ]);
  });

  it("flushes a trailing event without the final blank line", () => {
    const parser = new SseParser();
    expect(
      parser.push('event: message_complete\ndata: {"type":"message_complete"}'),
    ).toEqual([]);
    expect(parser.flush()).toEqual([
      { type: "message_complete", data: { type: "message_complete" } },
    ]);
    expect(parser.flush()).toEqual([]);
  });

  it("joins multi-line data payloads", () => {
    const parser = new SseParser();
    const events = parser.push(
      'event: message_delta\ndata: {"text":\ndata: "hello"}\n\n',
    );
    expect(events).toHaveLength(1);
    expect(events[0]?.data).toEqual({ text: "hello" });
  });
});
