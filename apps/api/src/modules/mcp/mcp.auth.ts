import type { NextFunction, Request, Response } from "express";
import {
  verifyAccessBearerToken,
  verifyEvalBearerToken,
} from "../../middleware/auth.middleware";
import { ApiError } from "../../utils/api-error";
import { asyncHandler } from "../../utils/async-handler";
import type { McpAuthContext } from "./mcp.context";

/**
 * Resolves an Authorization header to an authenticated MCP context.
 *
 * Two existing bearer credential types are accepted, verified by the
 * same helpers the REST middleware uses:
 * - Web access JWTs (JWTs are the only tokens containing ".").
 * - Opaque evaluation tokens from POST /api/eval/token, which the
 *   auth middleware already documents as the intended MCP path.
 *
 * Identity comes only from the verified token and its AuthSession
 * row. Expired, revoked, malformed and unknown tokens are rejected;
 * a JWT-shaped token is verified as a JWT only, never downgraded.
 */
export async function resolveMcpBearerToken(
  authorization: string | undefined,
): Promise<McpAuthContext> {
  if (!authorization?.startsWith("Bearer ")) {
    throw ApiError.unauthorized("Authentication required");
  }
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) {
    throw ApiError.unauthorized("Authentication required");
  }

  const isJwtShaped = token.includes(".");
  const verified = isJwtShaped
    ? await verifyAccessBearerToken(token)
    : await verifyEvalBearerToken(token);

  return {
    userId: verified.user.id,
    email: verified.user.email,
    name: verified.user.name,
    sessionId: verified.sessionId,
    authMethod: isJwtShaped ? "jwt" : "eval",
  };
}

/**
 * Express middleware guarding every /mcp request (including GET and
 * DELETE session requests), so a session cannot outlive the token
 * that created it. Bearer header only: MCP clients do not send the
 * web cookie, and header-only auth keeps the transport testable with
 * the MCP Inspector.
 */
export const authenticateMcp = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const context = await resolveMcpBearerToken(req.headers.authorization);
    req.user = {
      id: context.userId,
      email: context.email,
      name: context.name,
    };
    req.sessionId = context.sessionId;
    req.mcpContext = context;
    next();
  },
);
