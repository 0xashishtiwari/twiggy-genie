import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { normalizeDatabaseUrl } from "../src/config/database";
import { errorHandler } from "../src/middleware/error.middleware";
import { isDbConnectionError, withDbRetry } from "../src/utils/db-retry";

function connectionError(): Error & { code: string } {
  return Object.assign(
    new Error("Can't reach database server at `ep-example-pooler.aws.neon.tech:5432`"),
    { code: "P1001" },
  );
}

describe("withDbRetry", () => {
  it("retries transient connection errors and then succeeds", async () => {
    let calls = 0;
    const result = await withDbRetry(async () => {
      calls += 1;
      if (calls < 3) throw connectionError();
      return "ok";
    });
    expect(result).toBe("ok");
    expect(calls).toBe(3);
  });

  it("does not retry non-connection errors", async () => {
    let calls = 0;
    await expect(
      withDbRetry(async () => {
        calls += 1;
        throw new Error("Unique constraint failed");
      }),
    ).rejects.toThrow("Unique constraint failed");
    expect(calls).toBe(1);
  });

  it("gives up after the configured attempts", async () => {
    let calls = 0;
    await expect(
      withDbRetry(async () => {
        calls += 1;
        throw connectionError();
      }, 2),
    ).rejects.toMatchObject({ code: "P1001" });
    expect(calls).toBe(2);
  });
});

describe("isDbConnectionError", () => {
  it("recognizes Prisma initialization errors", () => {
    const err = new Error("Invalid invocation");
    err.name = "PrismaClientInitializationError";
    expect(isDbConnectionError(err)).toBe(true);
  });

  it("recognizes P1001 by code and by message", () => {
    expect(isDbConnectionError({ code: "P1001" })).toBe(true);
    expect(
      isDbConnectionError(new Error("Can't reach database server at host:5432")),
    ).toBe(true);
    expect(isDbConnectionError(new Error("Validation failed"))).toBe(false);
  });
});

describe("errorHandler database mapping", () => {
  it("maps connection errors to a 503 response without internals", () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn().mockReturnThis();
    const res = { status, json } as unknown as Response;

    errorHandler(
      connectionError(),
      {} as Request,
      res,
      vi.fn() as NextFunction,
    );

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message:
        "Database is temporarily unavailable. Please try again in a moment.",
    });
  });

  it("maps a missing table (P2021) to a 503 setup hint", () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn().mockReturnThis();
    const res = { status, json } as unknown as Response;
    const err = new Prisma.PrismaClientKnownRequestError(
      "The table `public.User` does not exist in the current database.",
      {
        code: "P2021",
        clientVersion: "6.19.3",
        meta: { modelName: "User", table: "public.User" },
      },
    );

    errorHandler(err, {} as Request, res, vi.fn() as NextFunction);

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message:
        "Database tables are not set up yet. Run prisma migrate deploy and try again.",
    });
  });
});

describe("normalizeDatabaseUrl", () => {
  it("adds connect_timeout, pgbouncer for pooler hosts, and sslmode", () => {
    const normalized = normalizeDatabaseUrl(
      "postgresql://user:pass@ep-example-pooler.aws.neon.tech:5432/neondb?sslmode=require",
    );
    expect(normalized).toContain("connect_timeout=30");
    expect(normalized).toContain("pgbouncer=true");
    expect(normalized).toContain("sslmode=require");
  });

  it("leaves non-pooler URLs from gaining the pgbouncer flag", () => {
    const normalized = normalizeDatabaseUrl(
      "postgresql://user:pass@db.example.com:5432/neondb",
    );
    expect(normalized).not.toContain("pgbouncer=true");
    expect(normalized).toContain("connect_timeout=30");
  });

  it("passes through invalid URLs unchanged", () => {
    expect(normalizeDatabaseUrl("not a url")).toBe("not a url");
    expect(normalizeDatabaseUrl(undefined)).toBeUndefined();
  });
});
