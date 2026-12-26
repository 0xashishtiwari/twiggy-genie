"use client";

import { motion } from "framer-motion";
import { RotateCcw, Sparkles, Store } from "lucide-react";
import type { ChatMessage, Dish, Restaurant } from "@/lib/types";
import { FoodCard } from "@/components/cards/food-card";
import { RestaurantCard } from "@/components/cards/restaurant-card";
import { groupDishesByRestaurant } from "@/lib/recommendations";
import { ToolActivity } from "./tool-activity";
import { ApprovalCard, type ApprovalDecisionInput } from "./approval-card";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  message: ChatMessage;
  selectedRestaurantId: string | null;
  cartQuantityByDishId: Record<string, number>;
  onAddDish: (dish: Dish) => void;
  onIncrementDish: (dish: Dish) => void;
  onDecrementDish: (dish: Dish) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onSuggestion: (text: string) => void;
  onApprove?: (message: ChatMessage, decision: ApprovalDecisionInput) => void;
  onRetry?: (message: ChatMessage) => void;
  pendingDishIds?: string[];
}

const rise = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
};

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function MessageBubble({
  message,
  selectedRestaurantId,
  cartQuantityByDishId,
  onAddDish,
  onIncrementDish,
  onDecrementDish,
  onSelectRestaurant,
  onSuggestion,
  onApprove,
  onRetry,
  pendingDishIds = [],
}: MessageBubbleProps) {
  if (message.role === "user") {
    return (
      <motion.div {...rise} className="flex justify-end">
        <div className="max-w-[85%] sm:max-w-[72%]">
          <div className="rounded-[24px] rounded-br-lg bg-forest px-4.5 py-3 text-[15px] font-medium leading-relaxed text-white shadow-[0_8px_24px_rgba(47,74,58,0.25)]">
            {message.content}
          </div>
          <p className="pt-1.5 text-right text-[11px] tabular-nums text-muted-foreground/80">
            {formatTime(message.createdAt)}
          </p>
        </div>
      </motion.div>
    );
  }

  // Recommendations render as soon as the backend emits them, even
  // while the reply is still streaming. Waiting for message_complete
  // made dishes appear seconds late on slow turns.
  const showCards = Boolean(
    message.dishes?.length || message.restaurants?.length,
  );

  return (
    <motion.div {...rise} className="flex gap-3 sm:gap-3.5">
      <div
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-forest text-white shadow-[0_4px_16px_rgba(47,74,58,0.35)] ring-2 ring-border sm:size-10"
        aria-hidden
      >
        <Sparkles className="size-4" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2 pb-1.5">
          <span className="text-[13px] font-extrabold tracking-tight text-foreground">
            Genie
          </span>
          <span className="text-[11px] tabular-nums text-muted-foreground/80">
            {formatTime(message.createdAt)}
          </span>
          {message.isStreaming ? (
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-bold text-accent">
              Typing…
            </span>
          ) : null}
        </p>

        <div className="space-y-3.5">
          {message.toolSteps && message.toolSteps.length > 0 ? (
            <ToolActivity steps={message.toolSteps} />
          ) : null}

          {message.content ? (
            <p className="max-w-[680px] whitespace-pre-wrap break-words text-[15.5px] leading-[1.65] text-foreground/90">
              {message.content}
              {message.isStreaming ? (
                <span className="ml-1.5 inline-block h-4 w-[3px] translate-y-0.5 animate-pulse rounded-full bg-forest align-baseline" />
              ) : null}
            </p>
          ) : message.isStreaming && !message.toolSteps?.length ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-4 py-3">
              <span className="text-[12.5px] font-medium text-muted-foreground">
                Genie is thinking
              </span>
              <span className="ml-1 flex items-center gap-1" aria-hidden>
                <span className="size-1.5 animate-bounce rounded-full bg-forest [animation-delay:0ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-forest [animation-delay:150ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-forest [animation-delay:300ms]" />
              </span>
              <span className="sr-only">Genie is thinking</span>
            </div>
          ) : null}

          {!message.isStreaming && message.preview ? (
            <ApprovalCard
              preview={message.preview}
              state={message.approvalState ?? "awaiting"}
              isApproving={message.isApproving ?? false}
              errorMessage={message.errorMessage}
              onApprove={(decision) => onApprove?.(message, decision)}
            />
          ) : null}

          {!message.isStreaming && message.errorMessage && !message.preview ? (
            <div className="flex max-w-[560px] items-start gap-3 rounded-[20px] border border-red-400/25 bg-red-500/10 px-4 py-3.5">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-[12px] font-extrabold text-white">
                !
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] leading-relaxed text-[#b3261e]">
                  {message.errorMessage}
                </p>
                {onRetry ? (
                  <button
                    type="button"
                    onClick={() => onRetry(message)}
                    className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-red-500/20 px-3 py-1.5 text-[12px] font-bold text-red-100 ring-1 ring-red-400/30 transition hover:bg-red-500/30 active:scale-[0.97]"
                  >
                    <RotateCcw className="size-3.5" aria-hidden /> Retry message
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {showCards ? (
            <div className="space-y-5 pt-1">
              {message.restaurants && message.restaurants.length > 0 ? (
                <div className="max-w-[680px] space-y-2.5">
                  <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    <Store className="size-3.5 text-accent" aria-hidden />
                    Restaurants for you
                  </p>
                  <div className="grid gap-2.5">
                    {message.restaurants.slice(0, 2).map((restaurant) => (
                      <RestaurantCard
                        key={restaurant.id}
                        restaurant={restaurant}
                        isSelected={selectedRestaurantId === restaurant.id}
                        onSelect={onSelectRestaurant}
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {message.dishes && message.dishes.length > 0
                ? groupDishesByRestaurant(message.dishes).map((group) => (
                    <div
                      key={group.restaurantId}
                      className="min-w-0 space-y-2.5"
                    >
                      <p className="flex items-baseline gap-2">
                        <span className="text-[15px] font-extrabold tracking-tight text-foreground">
                          {group.restaurantName}
                        </span>
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent">
                          {group.dishes.length} dish
                          {group.dishes.length === 1 ? "" : "es"}
                        </span>
                      </p>
                      {/* Container-aware columns: auto-fill packs as many
                          >=210px tracks as actually fit the chat column
                          and wraps the rest, so every dish is visible. */}
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(210px,100%),1fr))] gap-2.5 sm:gap-3">
                        {group.dishes.map((dish) => (
                          <FoodCard
                            key={dish.id}
                            dish={dish}
                            quantityInCart={cartQuantityByDishId[dish.id] ?? 0}
                            pending={pendingDishIds.includes(dish.id)}
                            onAdd={onAddDish}
                            onIncrement={onIncrementDish}
                            onDecrement={onDecrementDish}
                          />
                        ))}
                      </div>
                    </div>
                  ))
                : null}
            </div>
          ) : null}

          {!message.isStreaming &&
          message.suggestions &&
          message.suggestions.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {message.suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onSuggestion(suggestion)}
                  className={cn(
                    "cursor-pointer rounded-full border border-border bg-muted",
                    "px-3.5 py-2 text-[13px] font-medium text-foreground/65",
                    "transition-all duration-200 hover:border-accent/50 hover:bg-accent-soft/70 hover:text-accent active:scale-[0.97]",
                  )}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}
