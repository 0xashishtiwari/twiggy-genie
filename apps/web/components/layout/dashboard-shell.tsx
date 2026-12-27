"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { Menu, ShoppingBag } from "lucide-react";
import { GenieLogo } from "@/components/ui/genie-logo";
import type { Conversation, Dish, Order, Restaurant } from "@/lib/types";
import { fetchDishes, fetchRestaurants } from "@/lib/api/catalogue";
import { getApiErrorMessage } from "@/lib/api/errors";
import { useApp } from "@/lib/store/app-context";
import { useAuth } from "@/lib/store/auth-context";
import { useChat } from "@/hooks/use-chat";
import { SidebarContent, type DashboardView } from "./sidebar";
import { CartPanel, CartCloseButton } from "./cart-panel";

export interface DashboardContextValue {
  chat: ReturnType<typeof useChat>;
  restaurants: Restaurant[];
  dishes: Dish[];
  isLoadingData: boolean;
  catalogueError: string | null;
  retryCatalogue: () => void;
  userName: string;
  selectedRestaurantId: string | null;
  cartQuantityByDishId: Record<string, number>;
  pendingDishIds: string[];
  handleAddDish: (dish: Dish) => void;
  handleIncrementDish: (dish: Dish) => void;
  handleDecrementDish: (dish: Dish) => void;
  handleSelectRestaurant: (restaurant: Restaurant) => void;
  handleBrowsePopular: () => void;
  handleReorder: (order: Order) => void;
  handleNewChat: () => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used inside DashboardShell");
  return ctx;
}

const VIEW_ROUTES: Record<DashboardView, string> = {
  chat: "/chat",
  orders: "/orders",
  settings: "/settings",
};

/**
 * Persistent dashboard layout for the protected /chat, /orders and
 * /settings routes. Rendering the shell (sidebar, cart, modals, chat
 * state) from a layout keeps it mounted across route changes, while
 * the active page is supplied by the route's children.
 */
export function DashboardShell({ children }: { children: ReactNode }) {
  const app = useApp();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const view: DashboardView = pathname.startsWith("/orders")
    ? "orders"
    : pathname.startsWith("/settings")
      ? "settings"
      : "chat";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [pendingDishIds, setPendingDishIds] = useState<string[]>([]);

  const restaurantsQuery = useQuery({
    queryKey: ["restaurants"],
    queryFn: fetchRestaurants,
    retry: false,
  });
  const dishesQuery = useQuery({
    queryKey: ["dishes"],
    queryFn: fetchDishes,
    retry: false,
  });

  const restaurants = restaurantsQuery.data ?? [];
  const dishes = dishesQuery.data ?? [];
  const isLoadingData = restaurantsQuery.isPending || dishesQuery.isPending;
  const catalogueError =
    restaurantsQuery.isError || dishesQuery.isError
      ? getApiErrorMessage(restaurantsQuery.error ?? dishesQuery.error)
      : null;
  const retryCatalogue = () => {
    void restaurantsQuery.refetch();
    void dishesQuery.refetch();
  };

  const chat = useChat();

  const handlePreviewOrder = () => {
    setCartOpen(false);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage("checkout");
  };

  const count = app.cart?.totalItemCount ?? 0;
  const cartQuantityByDishId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of app.cartItems) map[item.dishId] = item.quantity;
    return map;
  }, [app.cartItems]);

  const handleNewChat = () => {
    chat.newChat();
    setSidebarOpen(false);
    if (view !== "chat") router.push("/chat");
  };

  const handleNavigate = (next: DashboardView) => {
    setSidebarOpen(false);
    const target = VIEW_ROUTES[next];
    if (target !== pathname) router.push(target);
  };

  const handleSelectConversation = (conversation: Conversation) => {
    chat.selectConversation(conversation);
    setSidebarOpen(false);
    if (view !== "chat") router.push("/chat");
  };

  const handleAddDish = (dish: Dish) => {
    if (pendingDishIds.includes(dish.id)) return;
    setPendingDishIds((current) => [...current, dish.id]);
    void app
      .addToCart(dish.id, 1)
      .catch(() => undefined)
      .finally(() => {
        setPendingDishIds((current) => current.filter((id) => id !== dish.id));
      });
  };

  const handleIncrementDish = (dish: Dish) => {
    const qty = cartQuantityByDishId[dish.id] ?? 0;
    void app.updateQuantity(dish.id, qty + 1).catch(() => undefined);
  };

  const handleDecrementDish = (dish: Dish) => {
    const qty = cartQuantityByDishId[dish.id] ?? 0;
    void app.updateQuantity(dish.id, qty - 1).catch(() => undefined);
  };

  const handleSelectRestaurant = (restaurant: Restaurant) => {
    app.setSelectedRestaurant(restaurant.id);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage(`Show me dishes from ${restaurant.name}`);
  };

  const handleChangeRestaurant = (restaurant: Restaurant) => {
    app.setSelectedRestaurant(restaurant.id);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage(`Change restaurant to ${restaurant.name}`);
  };

  const handleBrowsePopular = () => {
    setCartOpen(false);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage("Show me your most popular dishes");
  };

  /** Empty-cart quick actions: send the prompt in chat (UI only). */
  const handleCartQuickAction = (prompt: string) => {
    setCartOpen(false);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage(prompt);
  };

  const handleReorder = async (order: Order) => {
    app.setSelectedRestaurant(order.restaurantId);
    let added = 0;
    for (const item of order.items) {
      try {
        await app.addToCart(item.dishId, item.quantity);
        added += 1;
      } catch {
        break;
      }
    }
    router.push("/chat");
    if (added > 0) {
      chat.appendAssistantMessage(
        `Reordered from ${order.restaurantName}. Your favourites are back in the cart. Say "checkout" in chat when you're ready to preview.`,
        ["checkout"],
      );
    }
    setCartOpen(true);
  };

  // Preference memory shortcut: latest order at the most frequently
  // ordered restaurant (mirrors the backend "usual" rule).
  const usual = useMemo(() => {
    const past = app.orders.filter((o) => o.status !== "CANCELLED");
    if (past.length === 0) return null;
    const counts = new Map<string, number>();
    for (const order of past) {
      counts.set(order.restaurantId, (counts.get(order.restaurantId) ?? 0) + 1);
    }
    let favouriteId = past[0]!.restaurantId;
    let favouriteCount = 0;
    for (const order of past) {
      const n = counts.get(order.restaurantId) ?? 0;
      if (n > favouriteCount) {
        favouriteId = order.restaurantId;
        favouriteCount = n;
      }
    }
    const latest = past.find((o) => o.restaurantId === favouriteId);
    if (!latest || latest.items.length === 0) return null;
    return {
      restaurantName: latest.restaurantName,
      itemsLabel: latest.items
        .map((item) => `${item.quantity} × ${item.name}`)
        .join(", "),
    };
  }, [app.orders]);

  const handleUsual = () => {
    setSidebarOpen(false);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage("my usual");
  };

  const handleLogout = () => {
    setSidebarOpen(false);
    void auth.logout().finally(() => {
      router.replace("/login");
    });
  };

  const sidebarProps = {
    conversations: chat.conversations,
    activeConversationId: chat.activeConversationId,
    view,
    userName: auth.user?.user.name ?? "",
    userEmail: auth.user?.user.email ?? "",
    usual,
    onUsual: handleUsual,
    onNewChat: handleNewChat,
    onSelectConversation: handleSelectConversation,
    onNavigate: handleNavigate,
    onLogout: handleLogout,
  };

  const cartProps = {
    restaurants,
    dishes,
    onPreviewOrder: handlePreviewOrder,
    onBrowsePopular: handleBrowsePopular,
    onChangeRestaurant: handleChangeRestaurant,
    onQuickAction: handleCartQuickAction,
  };

  const selectedRestaurant = restaurants.find(
    (r) => r.id === app.selectedRestaurantId,
  );

  const dashboardValue = useMemo<DashboardContextValue>(
    () => ({
      chat,
      restaurants,
      dishes,
      isLoadingData,
      catalogueError,
      retryCatalogue,
      userName: auth.user?.user.name ?? "",
      selectedRestaurantId: app.selectedRestaurantId,
      cartQuantityByDishId,
      pendingDishIds,
      handleAddDish,
      handleIncrementDish,
      handleDecrementDish,
      handleSelectRestaurant,
      handleBrowsePopular,
      handleReorder,
      handleNewChat,
    }),
    [
      chat,
      restaurants,
      dishes,
      isLoadingData,
      catalogueError,
      auth.user?.user.name,
      app.selectedRestaurantId,
      cartQuantityByDishId,
      pendingDishIds,
      handleAddDish,
      handleIncrementDish,
      handleDecrementDish,
      handleSelectRestaurant,
      handleBrowsePopular,
      handleReorder,
      handleNewChat,
    ],
  );

  return (
    <DashboardContext.Provider value={dashboardValue}>
      <div className="flex h-dvh overflow-hidden bg-surface text-foreground">
        {/* Desktop sidebar */}
        <aside className="hidden w-[272px] shrink-0 border-r border-border bg-subtle lg:block">
          <SidebarContent {...sidebarProps} />
        </aside>

        {/* Center */}
        <main className="flex min-w-0 flex-1 flex-col bg-surface">
          {/* Mobile and tablet top bar */}
          <header className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3 lg:hidden">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="flex size-10 items-center justify-center rounded-full border border-border bg-surface text-foreground-secondary shadow-xs transition hover:bg-subtle cursor-pointer"
            >
              <Menu className="size-[18px]" aria-hidden />
            </button>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-[11px] bg-primary text-primary-foreground shadow-xs">
                <GenieLogo className="size-4" />
              </span>
              <span className="text-[15px] font-extrabold tracking-tight text-foreground">
                Twiggy<span className="text-primary">Genie</span>
              </span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              {view === "chat" && selectedRestaurant ? (
                <span className="hidden max-w-[150px] items-center gap-1.5 truncate rounded-full bg-muted px-3 py-1.5 text-[12px] font-semibold text-primary min-[480px]:inline-flex">
                  {selectedRestaurant.name}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label={
                  count > 0 ? `Open cart, ${count} items` : "Open cart"
                }
                className="relative flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs transition hover:bg-primary-hover cursor-pointer xl:hidden"
              >
                <ShoppingBag className="size-[18px]" aria-hidden />
                {count > 0 ? (
                  <motion.span
                    key={count}
                    initial={{ scale: 0.6 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 22 }}
                    className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-surface text-[10px] font-extrabold text-primary ring-2 ring-surface"
                  >
                    {count}
                  </motion.span>
                ) : null}
              </button>
            </div>
          </header>

          {/* Desktop chat header */}
          {view === "chat" ? (
            <div className="hidden items-center justify-end bg-surface px-7 pt-4 lg:flex xl:hidden">
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  aria-label={
                    count > 0 ? `Open cart, ${count} items` : "Open cart"
                  }
                  className="relative flex size-10 items-center justify-center rounded-full border border-border bg-surface text-foreground-secondary shadow-xs transition hover:bg-subtle cursor-pointer xl:hidden"
                >
                  <ShoppingBag className="size-[18px]" aria-hidden />
                  {count > 0 ? (
                    <motion.span
                      key={count}
                      initial={{ scale: 0.6 }}
                      animate={{ scale: 1 }}
                      className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-extrabold text-primary-foreground ring-2 ring-surface"
                    >
                      {count}
                    </motion.span>
                  ) : null}
                </button>
              </div>
            </div>
          ) : null}

          <div className="min-h-0 flex-1 overflow-hidden bg-surface">
            <div className="h-full bg-surface">{children}</div>
          </div>
        </main>

        {/* Desktop cart */}
        <aside className="hidden w-[352px] shrink-0 border-l border-border bg-subtle xl:block">
          <CartPanel {...cartProps} />
        </aside>

        {/* Mobile sidebar drawer */}
        <AnimatePresence>
          {sidebarOpen ? (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSidebarOpen(false)}
                className="fixed inset-0 z-40 bg-foreground/40 lg:hidden"
              />
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-y-0 left-0 z-50 w-[288px] max-w-[86vw] overflow-hidden border-r border-border bg-subtle lg:hidden"
                role="dialog"
                aria-label="Menu"
              >
                <SidebarContent {...sidebarProps} />
              </motion.div>
            </>
          ) : null}
        </AnimatePresence>

        {/* Cart slide over for smaller screens */}
        <AnimatePresence>
          {cartOpen ? (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setCartOpen(false)}
                className="fixed inset-0 z-40 bg-foreground/40 xl:hidden"
              />
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-y-0 right-0 z-50 w-[360px] max-w-[92vw] overflow-hidden border-l border-border bg-subtle xl:hidden"
                role="dialog"
                aria-label="Your cart"
              >
                <div className="absolute right-4 top-4 z-10">
                  <CartCloseButton onClose={() => setCartOpen(false)} />
                </div>
                <CartPanel {...cartProps} compact />
              </motion.div>
            </>
          ) : null}
        </AnimatePresence>
      </div>
    </DashboardContext.Provider>
  );
}
