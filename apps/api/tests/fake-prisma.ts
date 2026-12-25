import { randomUUID } from "node:crypto";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * In-memory stand-in for the Prisma client used by the test suite.
 * It implements only the surface the services call, including unique
 * email enforcement (P2002) and interactive transactions, so route,
 * validation, hashing, session, and middleware logic all run for real
 * without needing a live Postgres in CI.
 */
function matchesValue(rowVal: unknown, cond: unknown): boolean {
  if (cond !== null && typeof cond === "object" && !Array.isArray(cond)) {
    const c = cond as Record<string, unknown>;
    if ("equals" in c) {
      return c["mode"] === "insensitive" &&
        typeof rowVal === "string" &&
        typeof c["equals"] === "string"
        ? rowVal.toLowerCase() === c["equals"].toLowerCase()
        : rowVal === c["equals"];
    }
    if ("contains" in c) {
      const hay = String(rowVal ?? "");
      const needle = String(c["contains"]);
      return c["mode"] === "insensitive"
        ? hay.toLowerCase().includes(needle.toLowerCase())
        : hay.includes(needle);
    }
    if ("in" in c)
      return (c["in"] as unknown[]).some((v) => String(v) === String(rowVal));
    if ("gte" in c) return Number(rowVal) >= Number(c["gte"]);
    if ("lte" in c) return Number(rowVal) <= Number(c["lte"]);
    if ("hasNot" in c)
      return Array.isArray(rowVal) && !rowVal.includes(c["hasNot"]);
    if ("has" in c) return Array.isArray(rowVal) && rowVal.includes(c["has"]);
    return true;
  }
  return rowVal === cond || String(rowVal) === String(cond);
}

function matchesWhere(row: any, where: any): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (key === "AND") {
      const subs = cond as any[];
      if (!subs.every((sub) => matchesWhere(row, sub))) return false;
      continue;
    }
    if (key === "NOT") {
      if (matchesWhere(row, cond)) return false;
      continue;
    }
    if (!matchesValue(row[key], cond)) return false;
  }
  return true;
}

function sortRows(rows: any[], orderBy: any): any[] {
  const specs = Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      for (const [field, dir] of Object.entries(spec)) {
        const av = a[field];
        const bv = b[field];
        let cmp = 0;
        if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
        else cmp = String(av).localeCompare(String(bv));
        if (cmp !== 0) return dir === "desc" ? -cmp : cmp;
      }
    }
    return 0;
  });
}

function applyList(rows: any[], args: any): any[] {
  const filtered = rows.filter((r) => matchesWhere(r, args?.where));
  const sorted = sortRows(filtered, args?.orderBy);
  const skip = args?.skip ?? 0;
  return sorted.slice(skip, skip + (args?.take ?? filtered.length));
}

function catalogueModel(rows: any[]) {
  return {
    findMany: async (args: any) => applyList(rows, args),
    count: async ({ where }: any = {}) =>
      rows.filter((r) => matchesWhere(r, where)).length,
    findUnique: async ({ where }: any) =>
      rows.find((r) => r.id === where.id) ?? null,
    upsert: async ({ where, create, update }: any) => {
      const idx = rows.findIndex((r) => r.id === where.id);
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], ...update };
        return rows[idx];
      }
      const row = { ...create };
      rows.push(row);
      return row;
    },
  };
}

export function createFakePrisma() {
  const users: any[] = [];
  const profiles: any[] = [];
  const sessions: any[] = [];
  const restaurants: any[] = [];
  const dishes: any[] = [];
  const carts: any[] = [];
  const cartItems: any[] = [];
  const orders: any[] = [];
  const orderItems: any[] = [];
  const orderConfirmations: any[] = [];
  const orderStatusHistories: any[] = [];
  const conversations: any[] = [];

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
          phone: null,
          deliveryAddress: null,
          latitude: null,
          longitude: null,
          defaultBudget: 500,
          spicePreference: "MEDIUM",
          notifications: true,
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
    restaurant: catalogueModel(restaurants),
    dish: catalogueModel(dishes),
    cart: {
      create: async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          status: "ACTIVE",
          ...data,
        };
        carts.push(row);
        return { ...row };
      },
      findFirst: async ({ where, include, orderBy }: any) => {
        const filtered = carts.filter((c) => matchesWhere(c, where));
        const sorted = sortRows(filtered, orderBy);
        const found = sorted[0];
        if (!found) return null;
        const copy = { ...found };
        if (include?.items) {
          copy.items = cartItems
            .filter((i) => i.cartId === found.id)
            .map((i) => ({ ...i }));
        }
        return copy;
      },
      findUnique: async ({ where }: any) => {
        const found = carts.find((c) => c.id === where.id);
        return found ? { ...found } : null;
      },
      update: async ({ where, data }: any) => {
        const found = carts.find((c) => c.id === where.id);
        if (!found) throw new Error("Cart not found");
        Object.assign(found, data);
        found.updatedAt = new Date();
        return { ...found };
      },
    },
    cartItem: {
      findUnique: async ({ where, include }: any) => {
        let found: any;
        if (where.id) {
          found = cartItems.find((i) => i.id === where.id);
        } else if (where.cartId_dishId) {
          found = cartItems.find(
            (i) =>
              i.cartId === where.cartId_dishId.cartId &&
              i.dishId === where.cartId_dishId.dishId,
          );
        }
        if (!found) return null;
        const copy = { ...found };
        if (include?.cart) {
          copy.cart = carts.find((c) => c.id === found.cartId) ?? null;
        }
        return copy;
      },
      upsert: async ({ where, create, update }: any) => {
        const idx = cartItems.findIndex(
          (i) =>
            i.cartId === where.cartId_dishId.cartId &&
            i.dishId === where.cartId_dishId.dishId,
        );
        if (idx >= 0) {
          const existing = cartItems[idx];
          const increment = update?.quantity?.increment;
          const direct = update?.quantity;
          cartItems[idx] = {
            ...existing,
            quantity:
              typeof increment === "number"
                ? existing.quantity + increment
                : typeof direct === "number"
                  ? direct
                  : existing.quantity,
            updatedAt: new Date(),
          };
          return { ...cartItems[idx] };
        }
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...create,
        };
        cartItems.push(row);
        return { ...row };
      },
      update: async ({ where, data }: any) => {
        const found = cartItems.find((i) => i.id === where.id);
        if (!found) throw new Error("Cart item not found");
        Object.assign(found, data);
        found.updatedAt = new Date();
        return { ...found };
      },
      delete: async ({ where }: any) => {
        const idx = cartItems.findIndex((i) => i.id === where.id);
        if (idx < 0) throw new Error("Cart item not found");
        const [removed] = cartItems.splice(idx, 1);
        return { ...removed };
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (let i = cartItems.length - 1; i >= 0; i -= 1) {
          if (matchesWhere(cartItems[i], where)) {
            cartItems.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },
    order: {
      create: async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          userId: data.user?.connect?.id ?? data.userId,
          restaurantId: data.restaurant?.connect?.id ?? data.restaurantId,
          cancelledAt: null,
          cancellationReason: null,
          ...data,
        };
        orders.push(row);
        return { ...row };
      },
      findMany: async (args: any) => {
        const filtered = orders.filter((o) => matchesWhere(o, args?.where));
        const sorted = sortRows(filtered, args?.orderBy);
        let start = 0;
        if (args?.cursor?.id) {
          const idx = sorted.findIndex((o) => o.id === args.cursor.id);
          start = idx >= 0 ? idx + (args.skip ?? 0) : 0;
        } else {
          start = args?.skip ?? 0;
        }
        const page = sorted.slice(start, start + (args?.take ?? sorted.length));
        return page.map((o: any) => {
          const copy = { ...o };
          if (args?.include?.restaurant) {
            copy.restaurant =
              restaurants.find((r) => r.id === o.restaurantId) ?? null;
          }
          if (args?.include?.items) {
            copy.items = orderItems
              .filter((i) => i.orderId === o.id)
              .map((i) => ({ ...i }));
          }
          return copy;
        });
      },
      findFirst: async ({ where, include }: any) => {
        const found = orders.find((o) => matchesWhere(o, where));
        if (!found) return null;
        const copy = { ...found };
        if (include?.restaurant) {
          copy.restaurant =
            restaurants.find((r) => r.id === found.restaurantId) ?? null;
        }
        if (include?.items) {
          copy.items = orderItems
            .filter((i) => i.orderId === found.id)
            .map((i) => ({ ...i }));
        }
        return copy;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const row of orders) {
          if (matchesWhere(row, where)) {
            Object.assign(row, data);
            row.updatedAt = new Date();
            count += 1;
          }
        }
        return { count };
      },
    },
    orderStatusHistory: {
      create: async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          ...data,
        };
        orderStatusHistories.push(row);
        return { ...row };
      },
      findMany: async (args: any) => {
        const filtered = orderStatusHistories.filter((h) =>
          matchesWhere(h, args?.where),
        );
        return sortRows(filtered, args?.orderBy);
      },
    },
    orderItem: {
      createMany: async ({ data }: any) => {
        for (const item of data) {
          orderItems.push({ id: randomUUID(), ...item });
        }
        return { count: data.length };
      },
    },
    orderConfirmation: {
      create: async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          usedAt: null,
          highValueConfirmedAt: null,
          ...data,
        };
        orderConfirmations.push(row);
        return { ...row };
      },
      findUnique: async ({ where }: any) => {
        const found = where.confirmationIdHash
          ? orderConfirmations.find(
              (c) => c.confirmationIdHash === where.confirmationIdHash,
            )
          : orderConfirmations.find((c) => c.id === where.id);
        return found ? { ...found } : null;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const row of orderConfirmations) {
          if (matchesWhere(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    conversation: {
      create: async ({ data }: any) => {
        const row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        conversations.push(row);
        return { ...row };
      },
      findUnique: async ({ where }: any) => {
        const found = conversations.find((c) => c.id === where.id);
        return found ? { ...found } : null;
      },
      update: async ({ where, data }: any) => {
        const found = conversations.find((c) => c.id === where.id);
        if (!found) throw new Error("Conversation not found");
        Object.assign(found, data);
        found.updatedAt = new Date();
        return { ...found };
      },
    },
    $queryRaw: async () => [],
    $transaction: async (fn: (tx: any) => Promise<unknown>) => fn(client),
    $disconnect: async () => undefined,
    __reset: () => {
      users.length = 0;
      profiles.length = 0;
      sessions.length = 0;
      restaurants.length = 0;
      dishes.length = 0;
      carts.length = 0;
      cartItems.length = 0;
      orders.length = 0;
      orderItems.length = 0;
      orderConfirmations.length = 0;
      orderStatusHistories.length = 0;
      conversations.length = 0;
    },
    __users: users,
    __profiles: profiles,
    __sessions: sessions,
    __restaurants: restaurants,
    __dishes: dishes,
    __orders: orders,
    __orderItems: orderItems,
    __orderConfirmations: orderConfirmations,
    __orderStatusHistories: orderStatusHistories,
    __conversations: conversations,
  };

  return client;
}

export type FakePrisma = ReturnType<typeof createFakePrisma>;
