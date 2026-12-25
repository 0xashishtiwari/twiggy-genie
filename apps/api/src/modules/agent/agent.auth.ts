import type { Request } from "express";
import {
  ACCESS_TOKEN_COOKIE,
  readBearerToken,
  readCookie,
} from "../../middleware/auth.middleware";
import { ApiError } from "../../utils/api-error";

/**
 * Extracts the raw access token (Bearer header, else the HttpOnly
 * cookie) for the request-scoped MCP connection. Authentication
 * itself already happened in the `authenticate` middleware; this
 * only recovers the credential value so the agent can call /mcp as
 * the same user. The token is never stored in graph state, logs, or
 * responses, and never sent to the browser.
 */
export function extractAccessToken(req: Request): string | null {
  return readBearerToken(req) ?? readCookie(req, ACCESS_TOKEN_COOKIE) ?? null;
}

export function requireAccessToken(req: Request): string {
  const token = extractAccessToken(req);
  if (!token) {
    throw ApiError.unauthorized("Authentication required");
  }
  return token;
}
