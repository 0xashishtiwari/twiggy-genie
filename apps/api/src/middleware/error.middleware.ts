import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { ApiError } from "../utils/api-error";
import { isDbConnectionError } from "../utils/db-retry";

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
}

function isTokenError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError")
  );
}

/**
 * Single place that turns thrown errors into API responses.
 * Unexpected errors return a generic 500 so internals never leak,
 * while still being logged on the server.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: err.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
    });
    return;
  }

  if (isDbConnectionError(err)) {
    const firstLine =
      err instanceof Error ? err.message.split("\n")[0] : String(err);
    console.error("[api] Database connection failed:", firstLine);
    res.status(503).json({
      success: false,
      message:
        "Database is temporarily unavailable. Please try again in a moment.",
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2021") {
      res.status(503).json({
        success: false,
        message:
          "Database tables are not set up yet. Run prisma migrate deploy and try again.",
      });
      return;
    }
    if (err.code === "P2002") {
      res.status(409).json({
        success: false,
        message: "A record with that value already exists",
      });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({ success: false, message: "Resource not found" });
      return;
    }
  }

  if (isTokenError(err)) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
    return;
  }

  console.error("[api] Unhandled error", err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}
