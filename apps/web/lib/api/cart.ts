import { apiClient } from "./client";
import { toApiClientError } from "./errors";
import type { ApiEnvelope, BackendCart } from "./types";

async function cartRequest<T>(
  promise: Promise<{ data: ApiEnvelope<T> }>,
): Promise<T> {
  try {
    const { data } = await promise;
    return data.data;
  } catch (err) {
    throw toApiClientError(err);
  }
}

/** Backend cart is the source of truth; prices/subtotal come from the server. */
export function fetchCart(): Promise<BackendCart> {
  return cartRequest(apiClient.get<ApiEnvelope<BackendCart>>("/cart"));
}

export function addCartItem(
  dishId: string,
  quantity = 1,
): Promise<BackendCart> {
  return cartRequest(
    apiClient.post<ApiEnvelope<BackendCart>>("/cart/items", {
      dishId,
      quantity,
    }),
  );
}

export function updateCartItemQuantity(
  itemId: string,
  quantity: number,
): Promise<BackendCart> {
  return cartRequest(
    apiClient.patch<ApiEnvelope<BackendCart>>(`/cart/items/${itemId}`, {
      quantity,
    }),
  );
}

export function removeCartItem(itemId: string): Promise<BackendCart> {
  return cartRequest(
    apiClient.delete<ApiEnvelope<BackendCart>>(`/cart/items/${itemId}`),
  );
}

export function clearCart(): Promise<BackendCart> {
  return cartRequest(apiClient.delete<ApiEnvelope<BackendCart>>("/cart"));
}
