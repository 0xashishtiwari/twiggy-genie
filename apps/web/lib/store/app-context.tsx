"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CartItem, Order, UserProfile } from "../types";
import type { BackendCart } from "../api/types";
import {
  addCartItem,
  clearCart as clearCartRequest,
  fetchCart,
  removeCartItem as removeCartItemRequest,
  updateCartItemQuantity,
} from "../api/cart";
import { fetchOrders, cancelOrder as cancelOrderRequest } from "../api/orders";
import { getApiErrorMessage } from "../api/errors";
import { useAuth } from "./auth-context";

interface AppState {
  /** Backend cart (source of truth) or null when empty/loading. */
  cart: BackendCart | null;
  cartItems: CartItem[];
  cartLoading: boolean;
  cartError: string | null;
  cartLoadError: string | null;
  selectedRestaurantId: string | null;
  orders: Order[];
  ordersLoading: boolean;
  ordersError: string | null;
  user: UserProfile;
  addToCart: (dishId: string, quantity?: number) => Promise<void>;
  updateQuantity: (dishId: string, quantity: number) => Promise<void>;
  removeFromCart: (dishId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  setSelectedRestaurant: (restaurantId: string | null) => void;
  cancelOrder: (orderId: string, reason?: string) => Promise<void>;
  refetchCart: () => void;
  refetchOrders: () => void;
}

const AppContext = createContext<AppState | null>(null);

const SPICE_LABELS: Record<string, UserProfile["spicePreference"]> = {
  mild: "Mild",
  medium: "Medium",
  hot: "Hot",
};

/**
 * Backend-backed app state. The cart and orders come from the REST
 * API via React Query (never localStorage, never client-computed
 * prices): every mutation invalidates the cart query, agent tool
 * activity invalidates it too (see use-chat), and checkout clears it
 * server-side. The profile shown here is derived from the
 * authenticated `/auth/me` response.
 */
export function AppProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const [localRestaurantId, setLocalRestaurantId] = useState<string | null>(
    null,
  );
  const [cartError, setCartError] = useState<string | null>(null);

  const authenticated = auth.status === "authenticated";

  // Global query defaults (60s staleTime, no focus refetch, single
  // retry) apply here on purpose: cart/orders change only through
  // mutations and agent turns, which invalidate explicitly. The old
  // staleTime: 0 + focus-refetch overrides caused a backend hit on
  // every mount, window focus and remount.
  const cartQuery = useQuery({
    queryKey: ["cart"],
    queryFn: fetchCart,
    enabled: authenticated,
  });
  const ordersQuery = useQuery({
    queryKey: ["orders"],
    queryFn: fetchOrders,
    enabled: authenticated,
  });

  const cart = cartQuery.data ?? null;
  const cartItems = useMemo<CartItem[]>(
    () =>
      (cart?.items ?? []).map((item) => ({
        dishId: item.dishId,
        quantity: item.quantity,
      })),
    [cart],
  );

  const invalidateCart = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["cart"] });
  }, [queryClient]);

  const runMutation = useCallback(
    async (fn: () => Promise<unknown>) => {
      try {
        setCartError(null);
        await fn();
        // Only a successful mutation can have changed the server
        // cart; refetching after a failure is a wasted call.
        await invalidateCart();
      } catch (err) {
        setCartError(getApiErrorMessage(err));
        throw err;
      }
    },
    [invalidateCart],
  );

  const addToCart = useCallback(
    async (dishId: string, quantity = 1) => {
      await runMutation(() => addCartItem(dishId, quantity));
    },
    [runMutation],
  );

  const updateQuantity = useCallback(
    async (dishId: string, quantity: number) => {
      const item = cart?.items.find((i) => i.dishId === dishId);
      if (!item) return;
      await runMutation(async () => {
        if (quantity <= 0) {
          await removeCartItemRequest(item.id);
        } else {
          await updateCartItemQuantity(item.id, quantity);
        }
      });
    },
    [cart, runMutation],
  );

  const removeFromCart = useCallback(
    async (dishId: string) => {
      const item = cart?.items.find((i) => i.dishId === dishId);
      if (!item) return;
      await runMutation(() => removeCartItemRequest(item.id));
    },
    [cart, runMutation],
  );

  const clearCart = useCallback(async () => {
    await runMutation(() => clearCartRequest());
  }, [runMutation]);

  const cancelMutation = useMutation({
    mutationFn: (input: { orderId: string; reason?: string }) =>
      cancelOrderRequest(input.orderId, input.reason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });

  const cancelOrder = useCallback(
    async (orderId: string, reason?: string) => {
      await cancelMutation.mutateAsync({ orderId, reason });
    },
    [cancelMutation],
  );

  const setSelectedRestaurant = useCallback((restaurantId: string | null) => {
    setLocalRestaurantId(restaurantId);
  }, []);

  const selectedRestaurantId =
    localRestaurantId ?? cart?.restaurant?.id ?? null;

  const profile = auth.user?.profile;
  const user = useMemo<UserProfile>(
    () => ({
      name: auth.user?.user.name ?? "",
      email: auth.user?.user.email ?? "",
      phone: profile?.phone ?? "",
      address: profile?.deliveryAddress ?? "",
      vegOnly: profile?.diet === "veg" || profile?.diet === "jain",
      spicePreference: SPICE_LABELS[profile?.spicePreference ?? ""] ?? "Medium",
      notifications: profile?.notifications ?? true,
    }),
    [auth.user, profile],
  );

  const value = useMemo<AppState>(
    () => ({
      cart,
      cartItems,
      cartLoading: cartQuery.isPending && authenticated,
      cartError,
      cartLoadError: cartQuery.isError
        ? getApiErrorMessage(cartQuery.error)
        : null,
      selectedRestaurantId,
      orders: ordersQuery.data ?? [],
      ordersLoading: ordersQuery.isPending && authenticated,
      ordersError: ordersQuery.isError
        ? getApiErrorMessage(ordersQuery.error)
        : null,
      user,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      setSelectedRestaurant,
      cancelOrder,
      refetchCart: () => void cartQuery.refetch(),
      refetchOrders: () => void ordersQuery.refetch(),
    }),
    [
      cart,
      cartItems,
      cartQuery.isPending,
      cartQuery.isError,
      cartQuery.error,
      cartError,
      selectedRestaurantId,
      ordersQuery.data,
      ordersQuery.isPending,
      ordersQuery.isError,
      ordersQuery.error,
      authenticated,
      user,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      setSelectedRestaurant,
      cancelOrder,
      cartQuery,
      ordersQuery,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
