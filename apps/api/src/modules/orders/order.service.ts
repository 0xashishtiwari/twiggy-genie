import type { OrderStatus } from "@prisma/client";
import { prisma } from "../../config/database";
import { ApiError } from "../../utils/api-error";
import { withDbRetry } from "../../utils/db-retry";
import { toRestaurantResponse } from "../restaurants/restaurant.service";
import * as orderRepository from "./order.repository";
import type {
  OrderListQuery,
  CancelOrderInput,
} from "./order.schema";
import type {
  OrderListResponse,
  OrderResponse,
  OrderTrackingResponse,
} from "./order.types";

const CANCELLABLE_STATUSES: OrderStatus[] = ["PLACED", "ACCEPTED"];

export function toOrderResponse(
  order: orderRepository.OrderWithRelations,
): OrderResponse {
  return {
    id: order.id,
    status: order.status,
    restaurant: toRestaurantResponse(order.restaurant),
    items: order.items.map((item) => ({
      dishId: item.dishId,
      dishName: item.dishName,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toNumber(),
      itemTotal: item.totalPrice.toNumber(),
    })),
    subtotal: order.subtotal.toNumber(),
    deliveryFee: order.deliveryFee.toNumber(),
    total: order.total.toNumber(),
    deliveryAddress: order.deliveryAddress,
    deliveryLatitude: order.deliveryLatitude,
    deliveryLongitude: order.deliveryLongitude,
    estimatedDeliveryAt: order.estimatedDeliveryAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    cancellationReason: order.cancellationReason,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

async function loadOwnedOrder(
  userId: string,
  orderId: string,
): Promise<orderRepository.OrderWithRelations> {
  const order = await withDbRetry(() =>
    orderRepository.findOrderForUser(prisma, userId, orderId),
  );
  if (!order) {
    // Same 404 for missing and other users' orders.
    throw ApiError.notFound("Order not found");
  }
  return order;
}

export async function listOrders(
  userId: string,
  query: OrderListQuery,
): Promise<OrderListResponse> {
  const rows = await withDbRetry(() =>
    orderRepository.listOrdersForUser({
      userId,
      status: query.status,
      cursor: query.cursor,
      limit: query.limit,
    }),
  );

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  const last = page[page.length - 1];

  return {
    items: page.map(toOrderResponse),
    nextCursor: hasMore && last ? last.id : null,
    hasMore,
  };
}

export async function getOrder(
  userId: string,
  orderId: string,
): Promise<OrderResponse> {
  const order = await loadOwnedOrder(userId, orderId);
  return toOrderResponse(order);
}

export async function trackOrder(
  userId: string,
  orderId: string,
): Promise<OrderTrackingResponse> {
  const order = await loadOwnedOrder(userId, orderId);
  const history = await orderRepository.findStatusHistory(orderId);

  return {
    orderId: order.id,
    status: order.status,
    estimatedDeliveryAt: order.estimatedDeliveryAt?.toISOString() ?? null,
    placedAt: order.createdAt.toISOString(),
    history: history.map((entry) => ({
      previousStatus: entry.previousStatus,
      newStatus: entry.newStatus,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export async function cancelOrder(
  userId: string,
  orderId: string,
  input: CancelOrderInput,
): Promise<OrderResponse> {
  const existing = await loadOwnedOrder(userId, orderId);

  // Idempotent: cancelling an already-cancelled order returns it
  // unchanged instead of erroring or writing duplicate history.
  if (existing.status === "CANCELLED") {
    return toOrderResponse(existing);
  }
  if (!CANCELLABLE_STATUSES.includes(existing.status)) {
    throw ApiError.conflict(
      "Order can no longer be cancelled after preparation has started",
    );
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const moved = await orderRepository.transitionOrderStatus(
      tx,
      orderId,
      existing.status,
      "CANCELLED",
      {
        cancelledAt: now,
        cancellationReason: input.reason ?? null,
      },
    );
    if (!moved) {
      // Lost a race with the simulator or a concurrent cancel.
      throw ApiError.conflict(
        "Order can no longer be cancelled after preparation has started",
      );
    }
    await orderRepository.createStatusHistory(
      tx,
      orderId,
      existing.status,
      "CANCELLED",
    );
  });

  return getOrder(userId, orderId);
}
