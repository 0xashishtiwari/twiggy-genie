import type { RestaurantResponse } from "../restaurants/restaurant.service";

export interface CartItemResponse {
  id: string;
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
}

export interface CartResponse {
  id: string | null;
  restaurant: RestaurantResponse | null;
  items: CartItemResponse[];
  subtotal: number;
  totalItemCount: number;
}
