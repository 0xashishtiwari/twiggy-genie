import type {
  Order,
  OrderConfirmation,
  Prisma,
  Restaurant,
  UserProfile,
} from "@prisma/client";
import { prisma } from "../../config/database";

type Tx = Prisma.TransactionClient;

export interface CreateConfirmationData {
  userId: string;
  cartId: string;
  confirmationIdHash: string;
  cartSnapshotHash: string;
  totalAmount: Prisma.Decimal;
  expiresAt: Date;
}

export async function createConfirmation(
  data: CreateConfirmationData,
): Promise<OrderConfirmation> {
  return prisma.orderConfirmation.create({ data });
}

export async function findConfirmationByHash(
  tx: Tx,
  confirmationIdHash: string,
): Promise<OrderConfirmation | null> {
  return tx.orderConfirmation.findUnique({
    where: { confirmationIdHash },
  });
}

/**
 * Atomically consumes a confirmation. The usedAt:null guard makes the
 * update succeed exactly once even under concurrent confirm requests:
 * the loser observes count 0 and must abort its transaction.
 */
export async function consumeConfirmation(
  tx: Tx,
  id: string,
  usedAt: Date,
  highValueConfirmedAt: Date | null,
): Promise<{ count: number }> {
  return tx.orderConfirmation.updateMany({
    where: { id, usedAt: null },
    data: {
      usedAt,
      ...(highValueConfirmedAt ? { highValueConfirmedAt } : {}),
    },
  });
}

export async function createOrder(
  tx: Tx,
  data: Prisma.OrderCreateInput,
): Promise<Order> {
  return tx.order.create({ data });
}

export async function createOrderItems(
  tx: Tx,
  items: Prisma.OrderItemCreateManyInput[],
): Promise<{ count: number }> {
  return tx.orderItem.createMany({ data: items });
}

export async function markCartCheckedOut(
  tx: Tx,
  cartId: string,
): Promise<void> {
  await tx.cart.update({
    where: { id: cartId },
    data: { status: "CHECKED_OUT" },
  });
}

export async function findUserProfileTx(
  tx: Tx,
  userId: string,
): Promise<UserProfile | null> {
  return tx.userProfile.findUnique({ where: { userId } });
}

export async function findRestaurantTx(
  tx: Tx,
  id: string,
): Promise<Restaurant | null> {
  return tx.restaurant.findUnique({ where: { id } });
}
