"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartAction, CartItem, Order, UserProfile } from "../types";
import { INITIAL_ORDERS } from "../data/mock-data";

interface AppState {
  cartItems: CartItem[];
  selectedRestaurantId: string | null;
  orders: Order[];
  user: UserProfile;
  addToCart: (dishId: string, restaurantId: string, quantity?: number) => void;
  updateQuantity: (dishId: string, quantity: number) => void;
  removeFromCart: (dishId: string) => void;
  clearCart: () => void;
  setSelectedRestaurant: (restaurantId: string, clearCart?: boolean) => void;
  applyCartActions: (actions: CartAction[]) => void;
  addOrder: (order: Order) => void;
  setOrders: (orders: Order[]) => void;
  updateUser: (user: UserProfile) => void;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [user, setUser] = useState<UserProfile>({
    name: "Ashis Kumar",
    email: "ashis@example.com",
    phone: "9876543210",
    address: "Home, 14 100 Feet Road, Indiranagar, Bengaluru",
    vegOnly: false,
    spicePreference: "Medium",
    notifications: true,
  });

  const setSelectedRestaurant = useCallback(
    (restaurantId: string, clearCart = false) => {
      setSelectedRestaurantId(restaurantId);
      if (clearCart) setCartItems([]);
    },
    [],
  );

  const addToCart = useCallback(
    (dishId: string, restaurantId: string, quantity = 1) => {
      if (selectedRestaurantId && selectedRestaurantId !== restaurantId) {
        setCartItems([{ dishId, quantity }]);
      } else {
        setCartItems((items) => {
          const existing = items.find((i) => i.dishId === dishId);
          if (existing) {
            return items.map((i) =>
              i.dishId === dishId ? { ...i, quantity: i.quantity + quantity } : i,
            );
          }
          return [...items, { dishId, quantity }];
        });
      }
      setSelectedRestaurantId(restaurantId);
    },
    [selectedRestaurantId],
  );

  const updateQuantity = useCallback((dishId: string, quantity: number) => {
    setCartItems((items) =>
      quantity <= 0
        ? items.filter((i) => i.dishId !== dishId)
        : items.map((i) => (i.dishId === dishId ? { ...i, quantity } : i)),
    );
  }, []);

  const removeFromCart = useCallback((dishId: string) => {
    setCartItems((items) => items.filter((i) => i.dishId !== dishId));
  }, []);

  const clearCart = useCallback(() => setCartItems([]), []);

  const applyCartActions = useCallback((actions: CartAction[]) => {
    for (const action of actions) {
      switch (action.type) {
        case "clear":
          setCartItems([]);
          break;
        case "add":
          setCartItems((items) => {
            const existing = items.find((i) => i.dishId === action.dishId);
            if (existing) {
              return items.map((i) =>
                i.dishId === action.dishId
                  ? { ...i, quantity: i.quantity + action.quantity }
                  : i,
              );
            }
            return [...items, { dishId: action.dishId, quantity: action.quantity }];
          });
          break;
        case "remove":
          setCartItems((items) => items.filter((i) => i.dishId !== action.dishId));
          break;
        case "setQuantity":
          setCartItems((items) =>
            action.quantity <= 0
              ? items.filter((i) => i.dishId !== action.dishId)
              : items.map((i) =>
                  i.dishId === action.dishId ? { ...i, quantity: action.quantity } : i,
                ),
          );
          break;
        case "selectRestaurant":
          setSelectedRestaurantId(action.restaurantId);
          if (action.clearCart) setCartItems([]);
          break;
      }
    }
  }, []);

  const addOrder = useCallback((order: Order) => {
    setOrders((current) => [order, ...current]);
  }, []);

  const updateUser = useCallback((next: UserProfile) => setUser(next), []);

  const value = useMemo<AppState>(
    () => ({
      cartItems,
      selectedRestaurantId,
      orders,
      user,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      setSelectedRestaurant,
      applyCartActions,
      addOrder,
      setOrders,
      updateUser,
    }),
    [
      cartItems,
      selectedRestaurantId,
      orders,
      user,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      setSelectedRestaurant,
      applyCartActions,
      addOrder,
      updateUser,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
