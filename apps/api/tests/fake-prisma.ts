import { randomUUID } from "node:crypto";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * In-memory stand-in for the Prisma client used by the test suite.
 * It implements only the surface the services call, including unique
 * email enforcement (P2002) and interactive transactions, so route,
 * validation, hashing, session, and middleware logic all run for real
 * without needing a live Postgres in CI.
 */
export function createFakePrisma() {
  const users: any[] = [];
  const profiles: any[] = [];
  const sessions: any[] = [];

  const withProfile = (user: any, include?: { profile?: boolean }) => {
    if (!user) return null;
    const copy = { ...user };
    if (include?.profile) {
      copy.profile = profiles.find((p) => p.userId === user.id) ?? null;
    }
    return copy;
  };

  const client: any = {
    user: {
      create: async ({ data }: any) => {
        if (users.some((u) => u.email === data.email)) {
          throw Object.assign(new Error("Unique constraint failed"), {
            code: "P2002",
          });
        }
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        users.push(row);
        return { ...row };
      },
      findUnique: async ({ where, include }: any) => {
        const found = users.find((u) =>
          where.id ? u.id === where.id : u.email === where.email,
        );
        return withProfile(found, include);
      },
      update: async ({ where, data }: any) => {
        const found = users.find((u) => u.id === where.id);
        if (!found) throw new Error("User not found");
        Object.assign(found, data);
        found.updatedAt = new Date();
        return { ...found };
      },
    },
    userProfile: {
      create: async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          deliveryAddress: null,
          latitude: null,
          longitude: null,
          defaultBudget: 500,
          ...data,
        };
        profiles.push(row);
        return { ...row };
      },
      findUnique: async ({ where }: any) => {
        const found = profiles.find((p) => p.userId === where.userId);
        return found ? { ...found } : null;
      },
      update: async ({ where, data }: any) => {
        const found = profiles.find((p) => p.userId === where.userId);
        if (!found) throw new Error("Profile not found");
        Object.assign(found, data);
        found.updatedAt = new Date();
        return { ...found };
      },
    },
    authSession: {
      create: async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          revokedAt: null,
          ...data,
        };
        sessions.push(row);
        return { ...row };
      },
      findUnique: async ({ where }: any) => {
        const found = sessions.find((s) => s.id === where.id);
        return found ? { ...found } : null;
      },
      findFirst: async ({ where }: any) => {
        const found = sessions.find((s) => s.tokenHash === where.tokenHash);
        return found ? { ...found } : null;
      },
      update: async ({ where, data }: any) => {
        const found = sessions.find((s) => s.id === where.id);
        if (!found) throw new Error("Session not found");
        Object.assign(found, data);
        return { ...found };
      },
    },
    $transaction: async (fn: (tx: any) => Promise<unknown>) => fn(client),
    $disconnect: async () => undefined,
    __reset: () => {
      users.length = 0;
      profiles.length = 0;
      sessions.length = 0;
    },
    __users: users,
    __profiles: profiles,
    __sessions: sessions,
  };

  return client;
}

export type FakePrisma = ReturnType<typeof createFakePrisma>;
