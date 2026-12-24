import type {
  Cart,
  CartItem,
  Dish,
  Prisma,
  UserProfile,
} from "@prisma/client";
import { prisma } from "../../config/database";

type Tx = Prisma.TransactionClient;

export type CartWithItems = Cart & { items: CartItem[] };
export type CartItemWithCart = CartItem & { cart: Cart };

/**
 * Serializes cart mutations per user with a transaction-scoped
 * advisory lock, so concurrent adds cannot create two active carts
 * or mix restaurants. The lock releases automatically on commit.
 */
export async function lockUserCart(tx: Tx, userId: string): Promise<void> {
  // Cast to text: pg_advisory_xact_lock returns void, which Prisma's
  // $queryRaw cannot deserialize.
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))::text`;
}

export async function findActiveCart(
  tx: Tx,
  userId: string,
): Promise<CartWithItems | null> {
  return tx.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: { items: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function findActiveCartByUser(
  userId: string,
): Promise<CartWithItems | null> {
  return prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: { items: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function createCart(tx: Tx, userId: string): Promise<Cart> {
  return tx.cart.create({
    data: { userId, status: "ACTIVE" },
  });
}

export async function findCartItemWithCart(
  tx: Tx,
  itemId: string,
): Promise<CartItemWithCart | null> {
  return tx.cartItem.findUnique({
    where: { id: itemId },
    include: { cart: true },
  });
}

export async function listDishesByIds(tx: Tx, ids: string[]): Promise<Dish[]> {
  if (ids.length === 0) return [];
  return tx.dish.findMany({ where: { id: { in: ids } } });
}

export async function upsertCartItem(
  tx: Tx,
  cartId: string,
  dishId: string,
  quantity: number,
  unitPrice: Prisma.Decimal,
): Promise<CartItem> {
  return tx.cartItem.upsert({
    where: { cartId_dishId: { cartId, dishId } },
    create: { cartId, dishId, quantity, unitPrice },
    update: { quantity: { increment: quantity } },
  });
}

export async function updateCartItemQuantity(
  tx: Tx,
  itemId: string,
  quantity: number,
): Promise<CartItem> {
  return tx.cartItem.update({
    where: { id: itemId },
    data: { quantity },
  });
}

export async function deleteCartItem(tx: Tx, itemId: string): Promise<CartItem> {
  return tx.cartItem.delete({ where: { id: itemId } });
}

export async function deleteCartItems(tx: Tx, cartId: string): Promise<void> {
  await tx.cartItem.deleteMany({ where: { cartId } });
}

export async function findUserProfile(
  userId: string,
): Promise<UserProfile | null> {
  return prisma.userProfile.findUnique({ where: { userId } });
}
