import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/database";
import { getEnv, parseDurationMs } from "../../config/env";
import { ApiError } from "../../utils/api-error";
import { withDbRetry } from "../../utils/db-retry";
import { hashToken } from "../../utils/token-hash";
import {
  toProfileResponse,
  toUserResponse,
  type MeResponse,
} from "../users/user.service";
import type { IssuedSession } from "./auth.types";
import type { LoginInput, SignupInput } from "./auth.validation";

// bcrypt cost factor. 12 is a common production baseline.
const BCRYPT_ROUNDS = 12;

// Compared against when an email does not exist, so login timing does
// not reveal whether an account is registered.
let dummyHash: string | null = null;
function getDummyHash(): string {
  if (!dummyHash) {
    dummyHash = bcrypt.hashSync(randomBytes(16).toString("hex"), BCRYPT_ROUNDS);
  }
  return dummyHash;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

async function signupOnce(input: SignupInput): Promise<MeResponse> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) {
    throw ApiError.conflict("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  try {
    // User and profile are created atomically: an account without a
    // profile should never be observable.
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
        },
      });
      const profile = await tx.userProfile.create({
        data: {
          userId: user.id,
          diet: "NONVEG",
          allergens: [],
          city: "",
        },
      });
      return {
        user: toUserResponse(user),
        profile: toProfileResponse(profile),
      };
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw ApiError.conflict("An account with this email already exists");
    }
    throw err;
  }
}

/**
 * Signup is retried on transient connection errors (for example a
 * sleeping Neon compute waking up). Connection failures happen before
 * the transaction, so retrying cannot create duplicate accounts; the
 * unique-email check inside also guards the retry path.
 */
export async function signup(input: SignupInput): Promise<MeResponse> {
  return withDbRetry(() => signupOnce(input));
}

/**
 * Creates a server-side session row, then signs a short-lived JWT that
 * references it. Only the SHA-256 hash of the JWT is stored, so logout
 * can revoke the session and the middleware can reject a copied token
 * whose session has been revoked.
 */
async function issueWebSession(userId: string): Promise<IssuedSession> {
  const env = getEnv();
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_EXPIRES_IN));

  const session = await prisma.authSession.create({
    data: { userId, tokenHash: "", expiresAt },
  });

  const token = jwt.sign(
    { sub: userId, sid: session.id, type: "access" },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] },
  );

  await prisma.authSession.update({
    where: { id: session.id },
    data: { tokenHash: hashToken(token) },
  });

  return { token, sessionId: session.id, expiresAt };
}

async function loginOnce(
  input: LoginInput,
): Promise<{ session: IssuedSession; data: MeResponse }> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { profile: true },
  });

  const passwordOk = await bcrypt.compare(
    input.password,
    user?.passwordHash ?? getDummyHash(),
  );

  if (!user || !user.passwordHash || !passwordOk || !user.profile) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const session = await issueWebSession(user.id);

  return {
    session,
    data: {
      user: toUserResponse(user),
      profile: toProfileResponse(user.profile),
    },
  };
}

export async function login(
  input: LoginInput,
): Promise<{ session: IssuedSession; data: MeResponse }> {
  return withDbRetry(() => loginOnce(input));
}

export async function logout(sessionId: string): Promise<void> {
  await prisma.authSession.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(userId: string): Promise<MeResponse> {
  const user = await withDbRetry(() =>
    prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    }),
  );
  if (!user || !user.profile) {
    throw ApiError.notFound("User profile not found");
  }
  return {
    user: toUserResponse(user),
    profile: toProfileResponse(user.profile),
  };
}
