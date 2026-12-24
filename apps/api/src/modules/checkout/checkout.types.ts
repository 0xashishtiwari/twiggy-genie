import type { RestaurantResponse } from "../restaurants/restaurant.service";

export interface PreviewItem {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
  /** True when the catalogue price moved since the item was added. */
  priceChanged: boolean;
}

export interface OrderPreviewResponse {
  confirmationId: string;
  expiresAt: string;
  restaurant: RestaurantResponse;
  items: PreviewItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  requiresAdditionalConfirmation: boolean;
  deliveryAddress: string;
  estimatedDeliveryMinutes: number;
  estimatedDeliveryAt: string;
}

export interface OrderItemResponse {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
}

export interface OrderResponse {
  id: string;
  status: string;
  restaurantId: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryAddress: string;
  estimatedDeliveryAt: string | null;
  items: OrderItemResponse[];
  createdAt: string;
}
