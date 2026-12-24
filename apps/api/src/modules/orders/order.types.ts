import type { RestaurantResponse } from "../restaurants/restaurant.service";

export interface OrderItemSummary {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
}

export interface OrderResponse {
  id: string;
  status: string;
  restaurant: RestaurantResponse;
  items: OrderItemSummary[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryAddress: string;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  estimatedDeliveryAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderListResponse {
  items: OrderResponse[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface StatusHistoryEntry {
  previousStatus: string | null;
  newStatus: string;
  createdAt: string;
}

export interface OrderTrackingResponse {
  orderId: string;
  status: string;
  estimatedDeliveryAt: string | null;
  placedAt: string;
  history: StatusHistoryEntry[];
}
