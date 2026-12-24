import type {
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusHistory,
  Prisma,
  Restaurant,
} from "@prisma/client";
import { prisma } from "../../config/database";

type Tx = Prisma.TransactionClient;

export type OrderWithRelations = Order & {
  restaurant: Restaurant;
  items: OrderItem[];
};

const ORDER_INCLUDE = {
  restaurant: true,
  items: true,
} as const;

export interface ListOrdersArgs {
  userId: string;
  status?: OrderStatus;
  cursor?: string;
  limit: number;
}

/** Newest first, cursor-paginated by order id. Fetches limit+1 rows. */
export async function listOrdersForUser(
  args: ListOrdersArgs,
): Promise<OrderWithRelations[]> {
  return prisma.order.findMany({
    where: {
      userId: args.userId,
      ...(args.status ? { status: args.status } : {}),
    },
    include: ORDER_INCLUDE,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: args.limit + 1,
    ...(args.cursor ? { cursor: { id: args.cursor }, skip: 1 } : {}),
  });
}

export async function findOrderForUser(
  tx: Tx,
  userId: string,
  orderId: string,
): Promise<OrderWithRelations | null> {
  return tx.order.findFirst({
    where: { id: orderId, userId },
    include: ORDER_INCLUDE,
  });
}

export async function findStatusHistory(
  orderId: string,
): Promise<OrderStatusHistory[]> {
  return prisma.orderStatusHistory.findMany({
    where: { orderId },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Records a status transition. Always call inside the same
 * transaction as the matching Order update so history can never
 * diverge from the order row.
 */
export async function createStatusHistory(
  tx: Tx,
  orderId: string,
  previousStatus: OrderStatus | null,
  newStatus: OrderStatus,
): Promise<OrderStatusHistory> {
  return tx.orderStatusHistory.create({
    data: { orderId, previousStatus, newStatus },
  });
}

/**
 * Atomically moves an order from expectedStatus to nextStatus.
 * Returns false when the guard did not match (already moved by a
 * concurrent worker or cancelled), making transitions idempotent.
 */
export async function transitionOrderStatus(
  tx: Tx,
  orderId: string,
  expectedStatus: OrderStatus,
  nextStatus: OrderStatus,
  extraData?: Prisma.OrderUpdateManyMutationInput,
): Promise<boolean> {
  const result = await tx.order.updateMany({
    where: { id: orderId, status: expectedStatus },
    data: { status: nextStatus, ...extraData },
  });
  return result.count === 1;
}

/** Oldest-updated active orders first, for the lifecycle simulator. */
export async function findProgressableOrders(
  limit: number,
): Promise<Order[]> {
  return prisma.order.findMany({
    where: {
      status: {
        in: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"],
      },
    },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });
}
