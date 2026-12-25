import { randomUUID } from "node:crypto";
import type { Response } from "express";
import { Router } from "express";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { rateLimit } from "../../middleware/rate-limit.middleware";
import { asyncHandler } from "../../utils/async-handler";
import { authenticateMcp } from "./mcp.auth";
import type { McpServices } from "./mcp.context";
import { createMcpServer, defaultServices } from "./mcp.server";

interface McpSession {
  server: McpServer;
  transport: StreamableHTTPServerTransport;
  userId: string;
}

/**
 * Live sessions keyed by MCP session ID. In-memory by design for
 * this single-instance foundation, like the existing rate limiter;
 * sessions do not survive a restart and clients simply re-initialize.
 */
const sessions = new Map<string, McpSession>();

function sendJsonRpcError(
  res: Response,
  status: number,
  code: number,
  message: string,
): void {
  if (res.headersSent) return;
  res.status(status).json({
    jsonrpc: "2.0",
    error: { code, message },
    id: null,
  });
}

/**
 * Streamable HTTP transport (stateful sessions) mounted at /mcp:
 * - POST initialize creates a session (session ID returned in the
 *   mcp-session-id response header) bound to the authenticated user.
 * - Subsequent POSTs, the GET SSE stream, and DELETE session
 *   termination are routed to that session's transport.
 * - Every request, including GET/DELETE, passes authenticateMcp
 *   first, and a session ID presented by a different authenticated
 *   user is rejected as not found, so sessions cannot be hijacked
 *   across users.
 *
 * The request body was already parsed by the app-level JSON parser,
 * so it is handed to the transport as the parsed body.
 */
export function createMcpRouter(deps: McpServices = defaultServices): Router {
  const router = Router();

  router.use(
    rateLimit({ max: 300, windowMs: 60_000, keyPrefix: "mcp" }),
    authenticateMcp,
  );

  router.all(
    "/",
    asyncHandler(async (req, res) => {
      const context = req.mcpContext;
      if (!context) {
        sendJsonRpcError(res, 401, -32000, "Authentication required");
        return;
      }

      try {
        const sessionId = req.header("mcp-session-id");
        const initializeRequest =
          req.method === "POST" && isInitializeRequest(req.body);

        if (initializeRequest) {
          const server = createMcpServer(context, deps);
          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (newSessionId) => {
              sessions.set(newSessionId, {
                server,
                transport,
                userId: context.userId,
              });
            },
            onsessionclosed: (closedSessionId) => {
              sessions.delete(closedSessionId);
            },
          });
          // Set before connect(): the protocol client chains this
          // handler instead of replacing it.
          transport.onclose = () => {
            if (transport.sessionId !== undefined) {
              sessions.delete(transport.sessionId);
            }
          };
          await server.connect(transport);
          await transport.handleRequest(req, res, req.body);
          return;
        }

        if (!sessionId) {
          sendJsonRpcError(
            res,
            400,
            -32000,
            "Bad Request: No valid session ID provided",
          );
          return;
        }

        const session = sessions.get(sessionId);
        if (!session || session.userId !== context.userId) {
          sendJsonRpcError(res, 404, -32000, "Session not found");
          return;
        }

        await session.transport.handleRequest(req, res, req.body);
      } catch (err) {
        console.error("[mcp] Request handling failed", err);
        sendJsonRpcError(res, 500, -32603, "Internal server error");
      }
    }),
  );

  return router;
}
