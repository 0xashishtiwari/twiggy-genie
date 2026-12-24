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
import { Menu, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import type { Dish, Order, Restaurant } from "@/lib/types";
import { fetchDishes, fetchOrders, fetchRestaurants } from "@/lib/api/services";
import { INITIAL_CONVERSATIONS } from "@/lib/data/mock-data";
import { useApp } from "@/lib/store/app-context";
import { useAuth } from "@/lib/store/auth-context";
import { useChat } from "@/hooks/use-chat";
import { cartCount } from "@/lib/cart-utils";
import { SidebarContent, type DashboardView } from "./sidebar";
import { CartPanel, CartCloseButton } from "./cart-panel";
import { OpeningIntro } from "./opening-intro";
import { PreviewOrderModal } from "@/components/cart/preview-order-modal";
import { cn } from "@/lib/utils";

export interface DashboardContextValue {
  chat: ReturnType<typeof useChat>;
  restaurants: Restaurant[];
  dishes: Dish[];
  isLoadingData: boolean;
  userName: string;
  selectedRestaurantId: string | null;
  cartQuantityByDishId: Record<string, number>;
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
  const [previewOpen, setPreviewOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState<Order | null>(null);

  const restaurantsQuery = useQuery({
    queryKey: ["restaurants"],
    queryFn: fetchRestaurants,
  });
  const dishesQuery = useQuery({
    queryKey: ["dishes"],
    queryFn: fetchDishes,
  });
  const ordersQuery = useQuery({
    queryKey: ["orders"],
    queryFn: fetchOrders,
  });

  const restaurants = restaurantsQuery.data ?? [];
  const dishes = dishesQuery.data ?? [];
  const isLoadingData = restaurantsQuery.isPending || dishesQuery.isPending;

  useEffect(() => {
    if (ordersQuery.data) app.setOrders(ordersQuery.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordersQuery.data]);

  const openPreview = () => {
    if (app.cartItems.length > 0) {
      setCartOpen(false);
      setPreviewOpen(true);
    }
  };

  const chat = useChat({
    restaurants,
    dishes,
    onRequestPreview: openPreview,
  });

  useEffect(() => {
    chat.registerConversations(INITIAL_CONVERSATIONS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const count = cartCount(app.cartItems);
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

  const handleSelectConversation = (conversation: (typeof INITIAL_CONVERSATIONS)[number]) => {
    chat.selectConversation(conversation);
    setSidebarOpen(false);
    if (view !== "chat") router.push("/chat");
  };

  const handleAddDish = (dish: Dish) => {
    app.addToCart(dish.id, dish.restaurantId, 1);
  };

  const handleIncrementDish = (dish: Dish) => {
    const qty = cartQuantityByDishId[dish.id] ?? 0;
    app.updateQuantity(dish.id, qty + 1);
  };

  const handleDecrementDish = (dish: Dish) => {
    const qty = cartQuantityByDishId[dish.id] ?? 0;
    app.updateQuantity(dish.id, qty - 1);
  };

  const handleSelectRestaurant = (restaurant: Restaurant) => {
    if (app.selectedRestaurantId !== restaurant.id) {
      app.setSelectedRestaurant(restaurant.id, true);
    }
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage(`Show me dishes from ${restaurant.name}`);
  };

  const handleChangeRestaurant = (restaurant: Restaurant) => {
    app.applyCartActions([
      { type: "selectRestaurant", restaurantId: restaurant.id, clearCart: true },
    ]);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage(`Change restaurant to ${restaurant.name}`);
  };

  const handleBrowsePopular = () => {
    setCartOpen(false);
    if (view !== "chat") router.push("/chat");
    void chat.sendMessage("Show me your most popular dishes");
  };

  const handleReorder = (order: Order) => {
    app.setSelectedRestaurant(order.restaurantId, true);
    for (const item of order.items) {
      app.addToCart(item.dishId, order.restaurantId, item.quantity);
    }
    router.push("/chat");
    chat.appendAssistantMessage(
      `Reordered from ${order.restaurantName}. Your favourites are back in the cart, just preview when you are ready.`,
      ["Preview my order"],
    );
    setCartOpen(true);
  };

  const handleOrderPlaced = (order: Order) => {
    setPreviewOpen(false);
    setOrderPlaced(order);
    chat.appendAssistantMessage(
      `Order ${order.id} confirmed at ${order.restaurantName}. It should arrive soon. Enjoy your meal.`,
      ["Show me popular dishes"],
    );
    router.push("/chat");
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
    userName: auth.user?.user.name ?? app.user.name,
    userEmail: app.user.email,
    onNewChat: handleNewChat,
    onSelectConversation: handleSelectConversation,
    onNavigate: handleNavigate,
    onLogout: handleLogout,
  };

  const cartProps = {
    restaurants,
    dishes,
    onPreviewOrder: openPreview,
    onBrowsePopular: handleBrowsePopular,
    onChangeRestaurant: handleChangeRestaurant,
  };

  const selectedRestaurant = restaurants.find((r) => r.id === app.selectedRestaurantId);

  const dashboardValue = useMemo<DashboardContextValue>(
    () => ({
      chat,
      restaurants,
      dishes,
      isLoadingData,
      userName: auth.user?.user.name ?? app.user.name,
      selectedRestaurantId: app.selectedRestaurantId,
      cartQuantityByDishId,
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
      app.user.name,
      auth.user?.user.name,
      app.selectedRestaurantId,
      cartQuantityByDishId,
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
    <div className="flex h-dvh overflow-hidden bg-background">
      <OpeningIntro tone="app" />
      {/* Desktop sidebar */}
      <aside className="hidden w-[272px] shrink-0 lg:block">
        <div className="m-3 mr-0 h-[calc(100dvh-24px)] overflow-hidden rounded-panel border border-border bg-surface shadow-soft">
          <SidebarContent {...sidebarProps} />
        </div>
      </aside>

      {/* Center */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Mobile and tablet top bar */}
        <header className="flex items-center gap-3 px-4 pb-1 pt-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="flex size-10 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-soft transition hover:bg-muted cursor-pointer"
          >
            <Menu className="size-[18px]" />
          </button>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-[11px] bg-neutral-950 text-white shadow-[0_4px_12px_rgba(0,0,0,0.2)]">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-foreground">
              Twiggy Genie
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {view === "chat" && selectedRestaurant ? (
              <span className="hidden max-w-[150px] items-center gap-1.5 truncate rounded-full bg-accent-soft px-3 py-1.5 text-[12px] font-medium text-accent-dark min-[480px]:inline-flex">
                {selectedRestaurant.name}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={count > 0 ? `Open cart, ${count} items` : "Open cart"}
              className="relative flex size-10 items-center justify-center rounded-full bg-foreground text-white shadow-soft transition hover:bg-foreground/90 cursor-pointer xl:hidden"
            >
              <ShoppingBag className="size-[18px]" />
              {count > 0 ? (
                <motion.span
                  key={count}
                  initial={{ scale: 0.6 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 22 }}
                  className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white ring-2 ring-background"
                >
                  {count}
                </motion.span>
              ) : null}
            </button>
          </div>
        </header>

        {/* Desktop chat header */}
        {view === "chat" ? (
          <div className="hidden items-center gap-3 px-7 pb-1 pt-5 lg:flex">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium text-foreground">
                {chat.activeConversationId === "new"
                  ? "New conversation"
                  : chat.conversations.find((c) => c.id === chat.activeConversationId)?.title ??
                    "Conversation"}
              </p>
              <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                <ShieldCheck className="size-3.5 text-accent" />
                {selectedRestaurant
                  ? `Ordering from ${selectedRestaurant.name} · arrives in ${selectedRestaurant.etaMinutes}`
                  : "Genie finds it, you approve it. Nothing is ordered automatically."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={count > 0 ? `Open cart, ${count} items` : "Open cart"}
              className="relative ml-auto flex size-10 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-soft transition hover:bg-muted cursor-pointer xl:hidden"
            >
              <ShoppingBag className="size-[18px]" />
              {count > 0 ? (
                <motion.span
                  key={count}
                  initial={{ scale: 0.6 }}
                  animate={{ scale: 1 }}
                  className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white ring-2 ring-surface"
                >
                  {count}
                </motion.span>
              ) : null}
            </button>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-hidden">
          <div
            className={cn(
              "h-full",
              view === "chat" &&
                "lg:mx-3 lg:mb-3 lg:mt-2 lg:overflow-hidden lg:rounded-panel lg:border lg:border-border lg:bg-surface lg:shadow-soft",
            )}
          >
            {children}
          </div>
        </div>
      </main>

      {/* Desktop cart */}
      <aside className="hidden w-[352px] shrink-0 xl:block">
        <div className="m-3 ml-0 h-[calc(100dvh-24px)] overflow-hidden rounded-panel border border-border bg-surface shadow-soft">
          <CartPanel {...cartProps} />
        </div>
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
              className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-[2px] lg:hidden"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 left-0 z-50 m-2 w-[288px] max-w-[86vw] overflow-hidden rounded-panel border border-border bg-surface shadow-pop lg:hidden"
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
              className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-[2px] xl:hidden"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 right-0 z-50 m-2 w-[360px] max-w-[92vw] overflow-hidden rounded-panel border border-border bg-surface shadow-pop xl:hidden"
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

      {/* Order placed confirmation */}
      <AnimatePresence>
        {orderPlaced ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-5 left-1/2 z-[60] w-[calc(100vw-32px)] max-w-[420px] -translate-x-1/2 rounded-panel border border-border bg-surface p-5 shadow-pop"
            role="status"
          >
            <div className="flex items-start gap-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#eaf5ec] text-[18px] font-semibold text-[#1a7a34]">
                ✓
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-foreground">
                  Order {orderPlaced.id} confirmed
                </p>
                <p className="pt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                  {orderPlaced.restaurantName} is preparing your food. We will keep you
                  posted as it makes its way over.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderPlaced(null)}
                aria-label="Dismiss"
                className="shrink-0 rounded-full bg-muted px-3 py-1.5 text-[12px] font-medium text-foreground transition hover:bg-muted-dark/70 cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <PreviewOrderModal
        open={previewOpen}
        restaurants={restaurants}
        dishes={dishes}
        onClose={() => setPreviewOpen(false)}
        onPlaced={handleOrderPlaced}
      />
    </div>
    </DashboardContext.Provider>
  );
}
