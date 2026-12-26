import { apiClient } from "./client";
import { toApiClientError } from "./errors";
import type {
  ApiEnvelope,
  BackendOrder,
  BackendOrderList,
  BackendOrderTracking,
} from "./types";
import type { Order } from "../types";

function formatPlacedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function mapBackendOrder(row: BackendOrder): Order {
  return {
    id: row.id,
    restaurantId: row.restaurant.id,
    restaurantName: row.restaurant.name,
    items: row.items.map((item) => ({
      dishId: item.dishId,
      name: item.dishName,
      price: item.unitPrice,
      quantity: item.quantity,
      itemTotal: item.itemTotal,
    })),
    subtotal: row.subtotal,
    deliveryFee: row.deliveryFee,
    total: row.total,
    placedAt: formatPlacedAt(row.createdAt),
    createdAt: row.createdAt,
    status: row.status,
    address: row.deliveryAddress,
    estimatedDeliveryAt: row.estimatedDeliveryAt,
    cancellationReason: row.cancellationReason,
  };
}

export async function fetchOrders(): Promise<Order[]> {
  try {
    const { data } = await apiClient.get<ApiEnvelope<BackendOrderList>>(
      "/orders",
      { params: { limit: 50 } },
    );
    return data.data.items.map(mapBackendOrder);
  } catch (err) {
    throw toApiClientError(err);
  }
}

export async function fetchOrderTracking(
  orderId: string,
): Promise<BackendOrderTracking> {
  try {
    const { data } = await apiClient.get<ApiEnvelope<BackendOrderTracking>>(
      `/orders/${orderId}/track`,
    );
    return data.data;
  } catch (err) {
    throw toApiClientError(err);
  }
}

export async function cancelOrder(
  orderId: string,
  reason?: string,
): Promise<Order> {
  try {
    const { data } = await apiClient.post<ApiEnvelope<BackendOrder>>(
      `/orders/${orderId}/cancel`,
      reason ? { reason } : {},
    );
    return mapBackendOrder(data.data);
  } catch (err) {
    throw toApiClientError(err);
  }
}

/** Active lifecycle statuses that still benefit from polling. */
export const ACTIVE_ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
] as const;

export function isOrderActive(status: string): boolean {
  return (ACTIVE_ORDER_STATUSES as readonly string[]).includes(status);
}
