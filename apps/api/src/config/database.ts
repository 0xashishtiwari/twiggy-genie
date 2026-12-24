import { PrismaClient } from "@prisma/client";

/**
 * Normalizes the connection URL for hosted Postgres (Neon in dev):
 * - connect_timeout=30 gives a suspended compute time to wake up
 *   instead of failing the first query with P1001.
 * - Pooling endpoints (host contains "-pooler") get pgbouncer=true,
 *   which Prisma requires for PgBouncer-backed URLs.
 * - sslmode=require is set when absent, as hosted Postgres expects TLS.
 */
export function normalizeDatabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has("connect_timeout")) {
      url.searchParams.set("connect_timeout", "30");
    }
    if (url.hostname.includes("-pooler") && !url.searchParams.has("pgbouncer")) {
      url.searchParams.set("pgbouncer", "true");
    }
    if (!url.searchParams.has("sslmode")) {
      url.searchParams.set("sslmode", "require");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

/**
 * Single shared Prisma client. The global cache pattern prevents
 * exhausting database connections during development hot reloads.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: { url: normalizeDatabaseUrl(process.env["DATABASE_URL"]) },
    },
    log: process.env["NODE_ENV"] === "production" ? ["error"] : ["warn", "error"],
  });

if (process.env["NODE_ENV"] !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
