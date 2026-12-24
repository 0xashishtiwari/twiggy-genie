import type { NextFunction, Request, Response } from "express";
import { getEnv } from "../config/env";
import { ApiError } from "../utils/api-error";

interface Bucket {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  max: number;
  windowMs: number;
  keyPrefix: string;
}

/**
 * Fixed-window in-memory rate limiter for auth endpoints.
 * Adequate for a single instance foundation. For multiple instances,
 * swap the Map for a shared store such as Redis without changing callers.
 * Limits are raised under NODE_ENV=test so the suite stays deterministic.
 */
export function rateLimit({ max, windowMs, keyPrefix }: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();
  const effectiveMax = getEnv().NODE_ENV === "test" ? max * 1000 : max;

  return (req: Request, _res: Response, next: NextFunction): void => {
    const email =
      typeof req.body?.email === "string" ? req.body.email.toLowerCase() : "";
    const key = `${keyPrefix}:${req.ip ?? "unknown"}:${email}`;
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > effectiveMax) {
      next(ApiError.tooManyRequests());
      return;
    }
    next();
  };
}
