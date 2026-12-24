import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Tokens (JWTs and evaluation bearer tokens) are stored only as SHA-256
 * hashes. A database leak then does not hand out usable credentials.
 * SHA-256 is appropriate here because tokens are already high-entropy
 * random values, unlike passwords which need a slow KDF.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenHashMatches(token: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashToken(token), "utf8");
  const stored = Buffer.from(storedHash, "utf8");
  if (candidate.length !== stored.length) return false;
  return timingSafeEqual(candidate, stored);
}
