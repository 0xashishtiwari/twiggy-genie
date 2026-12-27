import { z } from "zod";

/**
 * Environment is parsed lazily on first use so tests can set process.env
 * before importing the app, and so a missing variable fails at startup
 * with a readable message instead of a stack of undefined values.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z
    .string()
    .min(
      32,
      "JWT_SECRET must be at least 32 characters. Use a long random value.",
    ),
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  // CORS compares against the browser Origin (scheme://host[:port]),
  // so normalize away any trailing slash/path in the configured URL.
  WEB_URL: z
    .string()
    .trim()
    .url()
    .transform((value) => new URL(value).origin)
    .default("http://localhost:3000"),
  // Web sessions are server-side rows (revocable on logout). The
  // lifetime must comfortably outlast browsing + a chat turn: the
  // previous 15m default had tokens expiring mid-turn in production
  // (agent MCP calls failing with 401) with no refresh flow.
  JWT_EXPIRES_IN: z.string().min(1).default("7d"),
  EVAL_TOKEN_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),
  // Genie agent: Gemini is optional (the agent falls back to a
  // deterministic heuristic extractor without a key).
  GEMINI_API_KEY: z.string().min(1).optional(),
  // Benchmarked Dec 2026: 3.1-flash-lite had a slightly faster median
  // but 12-49s tail spikes; 2.5 models 404 for new keys. Override
  // with GEMINI_MODEL to experiment.
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  MCP_SERVER_URL: z.string().url().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = envSchema.parse(process.env);
  }
  return cachedEnv;
}

const UNIT_MS: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/** Parses durations like "15m", "1h", "7d" into milliseconds. */
export function parseDurationMs(value: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(value.trim());
  const amount = match?.[1];
  const unit = match?.[2];
  if (!amount || !unit) {
    throw new Error(
      `Invalid duration "${value}". Expected a number followed by s, m, h, or d (for example "15m").`,
    );
  }
  return Number(amount) * (UNIT_MS[unit] ?? 0);
}
