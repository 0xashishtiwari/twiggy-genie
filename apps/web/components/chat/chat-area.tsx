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
  Sparkles,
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
    tileClass: "bg-accent-soft text-accent",
  },
  {
    icon: Sprout,
    label: "Healthy lunch",
    hint: "Fresh, light picks for the middle of your day",
    prompt: "Something healthy for lunch",
    tileClass: "bg-accent-soft text-accent",
  },
  {
    icon: Pizza,
    label: "Biryani for two",
    hint: "Comfort food, sized right for sharing",
    prompt: "Biryani for two please",
    tileClass: "bg-orange-400/15 text-[#b45a1b]",
  },
  {
    icon: CakeSlice,
    label: "Something sweet",
    hint: "Desserts and treats to finish on a high",
    prompt: "I want something sweet",
    tileClass: "bg-orange-400/15 text-[#b45a1b]",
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
    <div className="chat-bg flex h-full min-h-0 flex-col">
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
                <span className="flex size-14 items-center justify-center rounded-full border border-red-400/25 bg-red-500/10 text-[#b3261e]">
                  <X className="size-6" aria-hidden />
                </span>
                <h1 className="pt-5 text-[26px] font-extrabold tracking-tight text-foreground">
                  We couldn&apos;t load the menu
                </h1>
                <p className="pt-2 text-[14px] leading-relaxed text-muted-foreground">
                  {catalogueError} Check that the API is running, then try
                  again.
                </p>
                {onRetryCatalogue ? (
                  <Button
                    onClick={onRetryCatalogue}
                    className="mt-6 rounded-full bg-forest font-bold text-white hover:bg-accent-dark"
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
                className="flex flex-1 flex-col items-center justify-center py-8"
              >
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft/70 px-3.5 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.14em] text-accent">
                  <Sparkles className="size-3.5" aria-hidden />
                  Your AI food concierge
                </span>
                <h1 className="max-w-[560px] pt-5 text-center text-[34px] font-extrabold leading-[1.12] tracking-tight text-foreground sm:text-[44px]">
                  {greetingByTime()},{" "}
                  <span className="font-serif font-semibold italic text-accent">
                    {firstName}
                  </span>
                </h1>
                <p className="max-w-[520px] pt-3 text-center text-[15.5px] leading-relaxed text-muted-foreground">
                  Name a craving, a budget or a mood. I&apos;ll search live
                  menus, shortlist the best matches and build your cart —
                  nothing is ordered without your approval.
                </p>

                <div className="grid w-full max-w-[640px] gap-3 pt-9 sm:grid-cols-2">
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
                      className="group relative cursor-pointer rounded-[24px] border border-border bg-surface p-4.5 text-left shadow-[0_10px_30px_rgba(38,53,43,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 active:scale-[0.99]"
                    >
                      <span
                        className={cn(
                          "flex size-11 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105",
                          card.tileClass,
                        )}
                      >
                        <card.icon className="size-5" aria-hidden />
                      </span>
                      <ArrowUpRight
                        className="absolute right-4 top-4 size-4 text-accent opacity-0 transition-all duration-200 group-hover:opacity-100"
                        aria-hidden
                      />
                      <span className="block pt-3 text-[15px] font-bold tracking-tight text-foreground">
                        {card.label}
                      </span>
                      <span className="block pt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                        {card.hint}
                      </span>
                    </motion.button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-9">
                  {TRUST_POINTS.map((point) => (
                    <span
                      key={point.label}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground"
                    >
                      <point.icon className="size-4 text-accent" aria-hidden />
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
                            <span className="h-px flex-1 bg-muted-dark" />
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground/80">
                              {dayLabel(message.createdAt)}
                            </span>
                            <span className="h-px flex-1 bg-muted-dark" />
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
              className="absolute bottom-4 left-1/2 z-10 flex size-11 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full bg-forest text-white shadow-[0_8px_24px_rgba(47,74,58,0.35)] ring-4 ring-ivory transition hover:bg-accent-dark active:scale-95"
            >
              <ArrowDown className="size-5" aria-hidden />
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="shrink-0 bg-gradient-to-b from-transparent via-chat-bg/85 to-chat-bg px-4 pb-4 pt-5 sm:px-6 sm:pb-5">
        <div className="mx-auto w-full max-w-[880px]">
          <Composer onSend={onSend} disabled={isResponding} onStop={onStop} />
        </div>
      </div>
    </div>
  );
}
