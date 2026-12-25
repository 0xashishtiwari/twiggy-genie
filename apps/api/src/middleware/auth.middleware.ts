import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../config/database";
import { getEnv } from "../config/env";
import { ApiError } from "../utils/api-error";
import { withDbRetry } from "../utils/db-retry";
import { asyncHandler } from "../utils/async-handler";
import { hashToken, tokenHashMatches } from "../utils/token-hash";

export interface AuthUserContext {
  id: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
      sessionId?: string;
    }
  }
}

export const ACCESS_TOKEN_COOKIE = "access_token";

interface AccessTokenPayload extends jwt.JwtPayload {
  sub: string;
  sid: string;
  type: "access";
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.split("=");
    if (key?.trim() === name) {
      return decodeURIComponent(rest.join("=").trim());
    }
  }
  return undefined;
}

export function readBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return undefined;
  return header.slice("Bearer ".length).trim() || undefined;
}

export interface VerifiedBearerContext {
  user: AuthUserContext;
  sessionId: string;
}

/**
 * Verifies a web access JWT: signature and expiry first, then the
 * matching AuthSession row must exist, be unrevoked, unexpired, and
 * hash-match the presented token. The user identity comes only from
 * the verified token and session row, never from client input.
 * Exported so non-Express transports (the MCP server) can authenticate
 * with exactly the same rules as the REST middleware below.
 */
export async function verifyAccessBearerToken(
  token: string,
): Promise<VerifiedBearerContext> {
  let payload: AccessTokenPayload;
  try {
    payload = jwt.verify(token, getEnv().JWT_SECRET) as AccessTokenPayload;
  } catch {
    throw ApiError.unauthorized("Invalid or expired token");
  }

  if (payload.type !== "access" || !payload.sid || !payload.sub) {
    throw ApiError.unauthorized("Invalid or expired token");
  }

  const session = await prisma.authSession.findUnique({
    where: { id: payload.sid },
  });

  if (
    !session ||
    session.revokedAt !== null ||
    session.expiresAt.getTime() <= Date.now() ||
    session.userId !== payload.sub ||
    !tokenHashMatches(token, session.tokenHash)
  ) {
    throw ApiError.unauthorized("Session is no longer valid");
  }

  const user = await withDbRetry(() =>
    prisma.user.findUnique({
      where: { id: session.userId },
    }),
  );
  if (!user) {
    throw ApiError.unauthorized("Session is no longer valid");
  }

  return {
    user: { id: user.id, email: user.email, name: user.name },
    sessionId: session.id,
  };
}

/**
 * Authenticates web/API requests. Transports: HttpOnly cookie first,
 * then Authorization: Bearer <JWT>.
 */
export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = readBearerToken(req) ?? readCookie(req, ACCESS_TOKEN_COOKIE);
    if (!token) {
      throw ApiError.unauthorized("Authentication required");
    }

    const verified = await verifyAccessBearerToken(token);
    req.user = verified.user;
    req.sessionId = verified.sessionId;
    next();
  },
);

/**
 * Verifies an opaque bearer token issued by POST /api/eval/token.
 * These tokens are random values, not JWTs, so they are validated by
 * hashing the presented value and comparing it with AuthSession rows.
 * This is the path a future MCP server should use; it never falls back
 * to trusting a user ID supplied by a client or a model. Exported so
 * the MCP transport can authenticate with the same rules.
 */
export async function verifyEvalBearerToken(
  token: string,
): Promise<VerifiedBearerContext> {
  const session = await prisma.authSession.findFirst({
    where: { tokenHash: hashToken(token) },
  });

  if (
    !session ||
    session.revokedAt !== null ||
    session.expiresAt.getTime() <= Date.now()
  ) {
    throw ApiError.unauthorized("Invalid or expired token");
  }

  const user = await withDbRetry(() =>
    prisma.user.findUnique({
      where: { id: session.userId },
    }),
  );
  if (!user) {
    throw ApiError.unauthorized("Invalid or expired token");
  }

  return {
    user: { id: user.id, email: user.email, name: user.name },
    sessionId: session.id,
  };
}

export const authenticateEvalToken = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = readBearerToken(req);
    if (!token) {
      throw ApiError.unauthorized("Bearer token required");
    }

    const verified = await verifyEvalBearerToken(token);
    req.user = verified.user;
    req.sessionId = verified.sessionId;
    next();
  },
);
