/**
 * Retries database operations that fail with transient connection
 * errors. Hosted Postgres (Neon) suspends idle computes; the first
 * query after a wake-up can fail with P1001 ("Can't reach database
 * server") while the compute starts. Retrying a few times with a
 * short backoff turns that into a successful request instead of a 500.
 * Non-connection errors (constraints, validation) are never retried.
 */
const RETRYABLE_CODES = new Set(["P1001", "P1002", "P1008", "P1017", "P2024"]);

export function isDbConnectionError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const candidate = err as {
    name?: unknown;
    code?: unknown;
    errorCode?: unknown;
    message?: unknown;
  };

  if (candidate.name === "PrismaClientInitializationError") return true;

  const code =
    typeof candidate.code === "string"
      ? candidate.code
      : typeof candidate.errorCode === "string"
        ? candidate.errorCode
        : undefined;
  if (code && RETRYABLE_CODES.has(code)) return true;

  const message = typeof candidate.message === "string" ? candidate.message : "";
  return (
    message.includes("Can't reach database server") ||
    message.includes("Connection timed out") ||
    message.includes("Server has closed the connection")
  );
}

export async function withDbRetry<T>(
  operation: () => Promise<T>,
  attempts = 3,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (!isDbConnectionError(err) || attempt === attempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}
