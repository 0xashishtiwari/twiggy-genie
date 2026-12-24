import { randomBytes, randomUUID } from "node:crypto";
import { prisma } from "../../config/database";
import { getEnv } from "../../config/env";
import { hashToken } from "../../utils/token-hash";
import { dietToDb } from "../users/user.service";
import type { EvalTokenInput } from "./evaluation.validation";

/**
 * Creates a brand-new evaluation user on every call and returns a raw
 * bearer token for that user, exactly once. Only the SHA-256 hash of
 * the token is stored, in AuthSession, with an expiry of
 * EVAL_TOKEN_EXPIRES_DAYS (default 7 days). A future MCP server can
 * resolve Authorization: Bearer <token> back to this user through
 * authenticateEvalToken without ever trusting a client-supplied ID.
 */
export async function createEvalToken(input: EvalTokenInput): Promise<string> {
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(
    Date.now() + getEnv().EVAL_TOKEN_EXPIRES_DAYS * 86_400_000,
  );

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: `eval-${randomUUID()}@eval.twiggy.local`,
        name: "Evaluation User",
        passwordHash: null,
      },
    });

    await tx.userProfile.create({
      data: {
        userId: user.id,
        diet: dietToDb(input.diet),
        allergens: input.allergens,
        city: input.city,
        defaultBudget: input.budget,
      },
    });

    await tx.authSession.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt,
      },
    });
  });

  return rawToken;
}
