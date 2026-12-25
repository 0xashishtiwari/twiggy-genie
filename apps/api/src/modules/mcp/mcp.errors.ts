import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ZodError } from "zod";
import { ApiError } from "../../utils/api-error";

/**
 * Successful tool result: human-readable text plus structured content
 * matching the tool's declared outputSchema.
 */
export function toolSuccess<T extends object>(
  text: string,
  structuredContent: T,
): CallToolResult {
  return {
    content: [{ type: "text", text }],
    structuredContent: structuredContent as Record<string, unknown>,
  };
}

/**
 * Turns any thrown error into a tool-level error result.
 * ApiError messages are written for clients and are safe to surface;
 * Zod issues are flattened to field messages. Anything else is logged
 * server-side and replaced with a generic message so database errors,
 * stack traces and internals never reach the MCP client.
 */
export function toolError(err: unknown): CallToolResult {
  let message: string;
  if (err instanceof ApiError) {
    message = err.message;
  } else if (err instanceof ZodError) {
    const issues = err.issues
      .map(
        (issue) => `${issue.path.join(".") || "arguments"}: ${issue.message}`,
      )
      .join("; ");
    message = `Invalid arguments: ${issues}`;
  } else {
    console.error("[mcp] Unhandled tool error", err);
    message = "Tool execution failed. Please try again.";
  }
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}
