"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  CakeSlice,
  Leaf,
  Pizza,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ChatMessage, Dish, Restaurant } from "@/lib/types";
import { greetingByTime } from "@/lib/utils";
import { MessageBubble } from "./message-bubble";
import type { ApprovalDecisionInput } from "./approval-card";
import { Composer } from "./composer";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ChatAreaProps {
  messages: ChatMessage[];
  userName: string;
  isLoadingData: boolean;
  catalogueError?: string | null;
  onRetryCatalogue?: () => void;
  isResponding: boolean;
  restaurants: Restaurant[];
  dishes: Dish[];
  selectedRestaurantId: string | null;
  cartQuantityByDishId: Record<string, number>;
  onSend: (text: string) => void;
  onStop?: () => void;
  onAddDish: (dish: Dish) => void;
  onIncrementDish: (dish: Dish) => void;
  onDecrementDish: (dish: Dish) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onApprove?: (message: ChatMessage, decision: ApprovalDecisionInput) => void;
  onRetryMessage?: (message: ChatMessage) => void;
  pendingDishIds?: string[];
}

interface WelcomeCard {
  icon: LucideIcon;
  label: string;
  hint: string;
  prompt: string;
  tileClass: string;
}

const WELCOME_CARDS: WelcomeCard[] = [
  {
    icon: Leaf,
    label: "Paneer under ₹300",
    hint: "Veg favourites that stay light on the pocket",
    prompt: "Find me good paneer dishes under ₹300",
    tileClass: "bg-muted text-primary ring-1 ring-border",
  },
  {
    icon: Sprout,
    label: "Healthy lunch",
    hint: "Fresh, light picks for the middle of your day",
    prompt: "Something healthy for lunch",
    tileClass: "bg-success-soft text-success ring-1 ring-success/20",
  },
  {
    icon: Pizza,
    label: "Biryani for two",
    hint: "Comfort food, sized right for sharing",
    prompt: "Biryani for two please",
    tileClass: "bg-muted text-primary ring-1 ring-border",
  },
  {
    icon: CakeSlice,
    label: "Something sweet",
    hint: "Desserts and sweet treats",
    prompt: "I want something sweet",
    tileClass: "bg-warning-soft text-warning ring-1 ring-warning/20",
  },
];

const TRUST_POINTS = [
  { icon: Search, label: "Live menu search" },
  { icon: ShoppingBag, label: "Your cart, built for you" },
  { icon: ShieldCheck, label: "You approve every order" },
];

function dayLabel(ts: number): string {
  const date = new Date(ts);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(date, today)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function ChatArea({
  messages,
  userName,
  isLoadingData,
  catalogueError,
  onRetryCatalogue,
  isResponding,
  selectedRestaurantId,
  cartQuantityByDishId,
  onSend,
  onStop,
  onAddDish,
  onIncrementDish,
  onDecrementDish,
  onSelectRestaurant,
  onApprove,
  onRetryMessage,
  pendingDishIds = [],
}: ChatAreaProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const isEmpty = messages.length === 0 && !isLoadingData && !catalogueError;
  const firstName = userName.split(" ")[0]?.trim() || "there";

  // Smart autoscroll: follow new content only while the reader is at
  // (or sends their way to) the bottom; otherwise offer a jump button.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const last = messages[messages.length - 1];
    if (last?.role === "user") stickToBottomRef.current = true;
    if (stickToBottomRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: last?.role === "user" ? "smooth" : "auto",
      });
    }
  }, [messages]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distance < 160;
    setShowScrollDown(distance >= 160 && messages.length > 0);
  };

  const jumpToLatest = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current = true;
    setShowScrollDown(false);
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto"
        >
          <div className="mx-auto flex min-h-full w-full max-w-[880px] flex-col px-4 pb-8 pt-6 sm:px-6 sm:pt-8">
            {isLoadingData ? (
              <div className="space-y-5 pt-4" aria-label="Loading">
                <Skeleton className="h-9 w-64 bg-muted" />
                <Skeleton className="h-4 w-96 max-w-full bg-muted" />
                <div className="flex gap-3 pt-3">
                  <Skeleton className="size-10 shrink-0 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2.5">
                    <Skeleton className="h-4 w-3/4 bg-muted" />
                    <Skeleton className="h-4 w-1/2 bg-muted" />
                  </div>
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(210px,100%),1fr))] gap-3 pt-2">
                  <Skeleton className="h-56 rounded-[22px] bg-muted" />
                  <Skeleton className="h-56 rounded-[22px] bg-muted" />
                  <Skeleton className="h-56 rounded-[22px] bg-muted" />
                </div>
              </div>
            ) : catalogueError ? (
              <div className="mx-auto flex max-w-[460px] flex-1 flex-col items-center justify-center py-16 text-center">
                <span className="flex size-14 items-center justify-center rounded-full border border-destructive/25 bg-destructive-soft text-destructive">
                  <X className="size-6" aria-hidden />
                </span>
                <h1 className="pt-5 text-[26px] font-extrabold tracking-tight text-foreground">
                  We couldn&apos;t load the menu
                </h1>
                <p className="pt-2 text-[14px] leading-relaxed text-foreground-muted">
                  {catalogueError} Check that the API is running, then try
                  again.
                </p>
                {onRetryCatalogue ? (
                  <Button
                    onClick={onRetryCatalogue}
                    className="mt-6 rounded-full bg-primary font-bold text-primary-foreground shadow-xs hover:bg-primary-hover"
                  >
                    Retry
                  </Button>
                ) : null}
              </div>
            ) : isEmpty ? (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-1 flex-col items-center px-2 pb-16 pt-10 sm:pt-14"
              >
                <span
                  className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/70 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary"
                  aria-hidden
                >
                  <span className="size-1.5 rounded-full bg-primary" />
                  Your food concierge
                </span>
                <h1 className="max-w-[560px] text-balance text-center font-serif text-[36px] font-semibold leading-[1.08] tracking-[-0.01em] text-foreground sm:text-[46px]">
                  {greetingByTime()},{" "}
                  <span className="italic text-primary">{firstName}</span>
                </h1>
                <p className="mt-4 max-w-[460px] text-balance text-center text-[15px] leading-relaxed text-foreground-muted">
                  Type a dish, a budget or a mood. Genie searches live menus,
                  checks your diet and allergens, and builds your cart for
                  your approval.
                </p>

                <div className="mt-8 grid w-full max-w-[620px] gap-3 sm:grid-cols-2">
                  {WELCOME_CARDS.map((card, index) => (
                    <motion.button
                      key={card.label}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.35,
                        delay: 0.08 + index * 0.07,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      onClick={() => onSend(card.prompt)}
                      className="group flex cursor-pointer items-center gap-3.5 rounded-2xl border border-border bg-surface p-4 text-left shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-muted/40 hover:shadow-lift active:scale-[0.99]"
                    >
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
                          card.tileClass,
                        )}
                      >
                        <card.icon className="size-[18px]" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14.5px] font-bold leading-tight tracking-tight text-foreground">
                          {card.label}
                        </span>
                        <span className="mt-1 block text-[12.5px] leading-snug text-foreground-muted">
                          {card.hint}
                        </span>
                      </span>
                      <ArrowUpRight
                        className="size-4 shrink-0 text-primary opacity-0 transition-all duration-200 group-hover:opacity-100"
                        aria-hidden
                      />
                    </motion.button>
                  ))}
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                  {TRUST_POINTS.map((point) => (
                    <span
                      key={point.label}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-foreground-muted"
                    >
                      <point.icon
                        className="size-4 text-primary"
                        aria-hidden
                      />
                      {point.label}
                    </span>
                  ))}
                </div>
              </motion.div>
            ) : (
              <div className="space-y-8">
                <AnimatePresence initial={false}>
                  {messages.map((message, index) => {
                    const prev = messages[index - 1];
                    const showDivider =
                      !prev ||
                      dayLabel(prev.createdAt) !== dayLabel(message.createdAt);
                    return (
                      <Fragment key={message.id}>
                        {showDivider ? (
                          <div
                            className="flex items-center gap-3 pt-1"
                            aria-hidden
                          >
                            <span className="h-px flex-1 bg-border" />
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-foreground-muted">
                              {dayLabel(message.createdAt)}
                            </span>
                            <span className="h-px flex-1 bg-border" />
                          </div>
                        ) : null}
                        <MessageBubble
                          message={message}
                          selectedRestaurantId={selectedRestaurantId}
                          cartQuantityByDishId={cartQuantityByDishId}
                          onAddDish={onAddDish}
                          onIncrementDish={onIncrementDish}
                          onDecrementDish={onDecrementDish}
                          onSelectRestaurant={onSelectRestaurant}
                          onSuggestion={onSend}
                          onApprove={onApprove}
                          onRetry={onRetryMessage}
                          pendingDishIds={pendingDishIds}
                        />
                      </Fragment>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        <AnimatePresence>
          {showScrollDown ? (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.9 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={jumpToLatest}
              aria-label="Scroll to latest message"
              className="absolute bottom-4 left-1/2 z-10 flex size-11 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-primary-hover to-primary-hover text-primary-foreground shadow-lift ring-4 ring-surface transition hover:from-primary hover:to-primary-hover active:scale-95"
            >
              <ArrowDown className="size-5" aria-hidden />
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="shrink-0 border-t border-border bg-surface px-4 pb-4 pt-3 sm:px-6 sm:pb-5">
        <div className="mx-auto w-full max-w-[880px]">
          <Composer onSend={onSend} disabled={isResponding} onStop={onStop} />
        </div>
      </div>
    </div>
  );
}
