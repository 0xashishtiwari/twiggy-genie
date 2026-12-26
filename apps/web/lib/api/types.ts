/**
 * Backend DTOs mirroring apps/api response types exactly.
 * The API envelope is { success, message, data } and validation
 * failures add errors: [{ field, message }].
 */
export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BackendRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  isAvailable: boolean;
  priceBand: number;
}

export interface BackendDish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

export interface BackendCartItem {
  id: string;
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
}

export interface BackendCart {
  id: string | null;
  restaurant: BackendRestaurant | null;
  items: BackendCartItem[];
  subtotal: number;
  totalItemCount: number;
}

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface BackendOrderItem {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
}

export interface BackendOrder {
  id: string;
  status: string;
  restaurant: BackendRestaurant;
  items: BackendOrderItem[];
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

export interface BackendOrderList {
  items: BackendOrder[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface BackendStatusHistoryEntry {
  previousStatus: string | null;
  newStatus: string;
  createdAt: string;
}

export interface BackendOrderTracking {
  orderId: string;
  status: string;
  estimatedDeliveryAt: string | null;
  placedAt: string;
  history: BackendStatusHistoryEntry[];
}

/** Checkout preview facts carried by agent approval events. */
export interface AgentPreview {
  confirmationId?: string;
  expiresAt: string;
  restaurantId: string;
  restaurantName: string;
  items: {
    dishId: string;
    dishName: string;
    quantity: number;
    unitPrice: number;
    itemTotal: number;
    priceChanged: boolean;
  }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  requiresAdditionalConfirmation: boolean;
  deliveryAddress: string;
  estimatedDeliveryMinutes: number;
}

export interface ApproveResult {
  threadId: string;
  text: string;
  awaitingApproval: boolean;
  pendingPreview: AgentPreview | null;
  orderId: string | null;
  orderStatus: string | null;
}
