export interface SseEvent {
  /** Value of the `event:` line, or "message" when absent. */
  type: string;
  /** JSON-parsed payload when parseable, otherwise the raw data text. */
  data: unknown;
}

/**
 * Incremental Server-Sent Events parser. Handles chunk boundaries,
 * multiple events per chunk, partial/multi-line data, CRLF framing,
 * comment keep-alives, and a final event without trailing blank line
 * (via flush). Feed decoded text as it arrives from the reader.
 */
export class SseParser {
  private buffer = "";

  push(chunk: string): SseEvent[] {
    this.buffer += chunk.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const events: SseEvent[] = [];
    let boundary = this.buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const block = this.buffer.slice(0, boundary);
      this.buffer = this.buffer.slice(boundary + 2);
      const event = parseBlock(block);
      if (event !== null) events.push(event);
      boundary = this.buffer.indexOf("\n\n");
    }
    return events;
  }

  flush(): SseEvent[] {
    if (this.buffer.trim() === "") {
      this.buffer = "";
      return [];
    }
    const event = parseBlock(this.buffer);
    this.buffer = "";
    return event !== null ? [event] : [];
  }
}

function parseBlock(block: string): SseEvent | null {
  let type = "message";
  const dataLines: string[] = [];
  for (const rawLine of block.split("\n")) {
    const line = rawLine;
    if (line.startsWith(":")) continue; // comment / keep-alive
    if (line.startsWith("event:")) {
      type = line.slice("event:".length).trim() || "message";
    } else if (line.startsWith("data:")) {
      let value = line.slice("data:".length);
      if (value.startsWith(" ")) value = value.slice(1);
      dataLines.push(value);
    }
  }
  if (dataLines.length === 0) return null;
  const rawData = dataLines.join("\n");
  let data: unknown = rawData;
  try {
    data = JSON.parse(rawData) as unknown;
  } catch {
    data = rawData;
  }
  return { type, data };
}
