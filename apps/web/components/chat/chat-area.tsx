"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Leaf, Pizza, Sparkles, Sprout, CakeSlice } from "lucide-react";
import type { ChatMessage, Dish, Restaurant } from "@/lib/types";
import { SUGGESTED_PROMPTS } from "@/lib/data/mock-data";
import { greetingByTime } from "@/lib/utils";
import { MessageBubble } from "./message-bubble";
import { Composer } from "./composer";
import { Skeleton } from "@/components/ui/skeleton";

interface ChatAreaProps {
  messages: ChatMessage[];
  userName: string;
  isLoadingData: boolean;
  isResponding: boolean;
  restaurants: Restaurant[];
  dishes: Dish[];
  selectedRestaurantId: string | null;
  cartQuantityByDishId: Record<string, number>;
  onSend: (text: string) => void;
  onAddDish: (dish: Dish) => void;
  onIncrementDish: (dish: Dish) => void;
  onDecrementDish: (dish: Dish) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
}

const WELCOME_CARDS = [
  {
    icon: Leaf,
    label: "Paneer under ₹300",
    prompt: "Find me good paneer dishes under ₹300",
  },
  {
    icon: Sprout,
    label: "Healthy lunch",
    prompt: "Something healthy for lunch",
  },
  {
    icon: Pizza,
    label: "Biryani for two",
    prompt: "Biryani for two please",
  },
  {
    icon: CakeSlice,
    label: "Something sweet",
    prompt: "I want something sweet",
  },
];

export function ChatArea({
  messages,
  userName,
  isLoadingData,
  isResponding,
  selectedRestaurantId,
  cartQuantityByDishId,
  onSend,
  onAddDish,
  onIncrementDish,
  onDecrementDish,
  onSelectRestaurant,
}: ChatAreaProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isEmpty = messages.length === 0 && !isLoadingData;
  const firstName = userName.split(" ")[0] ?? userName;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[820px] px-4 pb-6 pt-6 sm:px-6 sm:pt-8">
          {isLoadingData ? (
            <div className="space-y-4 pt-2" aria-label="Loading">
              <Skeleton className="h-8 w-56" />
              <Skeleton className="h-4 w-80 max-w-full" />
              <div className="flex gap-3 pt-2">
                <Skeleton className="size-9 rounded-full" />
                <Skeleton className="h-20 flex-1" />
              </div>
              <div className="flex gap-3 overflow-hidden pt-1">
                <Skeleton className="h-56 w-[240px] shrink-0 rounded-card" />
                <Skeleton className="h-56 w-[240px] shrink-0 rounded-card" />
              </div>
            </div>
          ) : isEmpty ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="pt-6 sm:pt-10"
            >
              <div className="flex flex-col items-center text-center">
                <span className="flex size-14 items-center justify-center rounded-[20px] bg-accent-soft text-accent-dark shadow-soft">
                  <Sparkles className="size-6" aria-hidden />
                </span>
                <h1 className="pt-5 font-serif text-[28px] font-semibold italic leading-snug tracking-tight text-foreground sm:text-[34px]">
                  {greetingByTime()}, {firstName}
                </h1>
                <p className="max-w-[420px] pt-2 text-[15px] leading-relaxed text-muted-foreground">
                  Name a dish, a budget or a mood. Genie will search menus and
                  shortlist a few options.
                </p>
              </div>

              <div className="mx-auto grid max-w-[560px] grid-cols-2 gap-2.5 pt-8">
                {WELCOME_CARDS.map((card, index) => (
                  <motion.button
                    key={card.label}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.06 * index }}
                    onClick={() => onSend(card.prompt)}
                    className="group flex items-center gap-3 rounded-[20px] border border-border bg-surface p-4 text-left shadow-soft transition-all duration-200 hover:border-accent/40 hover:shadow-lift active:scale-[0.98] cursor-pointer"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-dark transition group-hover:bg-accent group-hover:text-white">
                      <card.icon className="size-4" />
                    </span>
                    <span className="text-[13.5px] font-medium leading-snug text-foreground">
                      {card.label}
                    </span>
                  </motion.button>
                ))}
              </div>

              <div className="flex flex-wrap justify-center gap-2 pt-5">
                {SUGGESTED_PROMPTS.slice(0, 4).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSend(prompt)}
                    className="rounded-full border border-border bg-surface px-3.5 py-2 text-[12.5px] text-muted-foreground shadow-soft transition-all duration-200 hover:border-accent/40 hover:bg-accent-soft hover:text-accent-dark active:scale-[0.97] cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="space-y-7">
              <AnimatePresence initial={false}>
                {messages.map((message) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    selectedRestaurantId={selectedRestaurantId}
                    cartQuantityByDishId={cartQuantityByDishId}
                    onAddDish={onAddDish}
                    onIncrementDish={onIncrementDish}
                    onDecrementDish={onDecrementDish}
                    onSelectRestaurant={onSelectRestaurant}
                    onSuggestion={onSend}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 px-4 pb-4 pt-2 sm:px-6 sm:pb-5">
        <div className="mx-auto w-full max-w-[820px]">
          <Composer onSend={onSend} disabled={isResponding} />
        </div>
      </div>
    </div>
  );
}
