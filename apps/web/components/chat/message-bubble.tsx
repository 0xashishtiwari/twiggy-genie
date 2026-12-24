"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { ChatMessage, Dish, Restaurant } from "@/lib/types";
import { FoodCard } from "@/components/cards/food-card";
import { RestaurantCard } from "@/components/cards/restaurant-card";
import { ToolActivity } from "./tool-activity";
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
}: MessageBubbleProps) {
  if (message.role === "user") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="flex justify-end"
      >
        <div className="max-w-[82%] rounded-[22px] rounded-br-md bg-foreground px-4.5 py-3 text-[15px] leading-relaxed text-white shadow-soft sm:max-w-[70%]">
          {message.content}
        </div>
      </motion.div>
    );
  }

  const showCards = !message.isStreaming && (message.dishes?.length || message.restaurants?.length);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex gap-3"
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-dark shadow-soft">
        <Sparkles className="size-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        {message.toolSteps && message.toolSteps.length > 0 ? (
          <ToolActivity steps={message.toolSteps} />
        ) : null}

        {message.content ? (
          <p className="max-w-[640px] text-[15px] leading-relaxed text-foreground">
            {message.content}
            {message.isStreaming ? (
              <span className="ml-1 inline-block h-4 w-[3px] translate-y-0.5 animate-pulse rounded-full bg-accent align-baseline" />
            ) : null}
          </p>
        ) : message.isStreaming ? (
          <div className="flex items-center gap-1.5 pt-1" aria-label="Genie is thinking">
            <span className="size-2 animate-bounce rounded-full bg-accent/70 [animation-delay:0ms]" />
            <span className="size-2 animate-bounce rounded-full bg-accent/70 [animation-delay:150ms]" />
            <span className="size-2 animate-bounce rounded-full bg-accent/70 [animation-delay:300ms]" />
          </div>
        ) : null}

        {showCards ? (
          <div className="space-y-3 pt-1">
            {message.restaurants && message.restaurants.length > 0 ? (
              <div className="grid max-w-[560px] gap-2.5">
                {message.restaurants.slice(0, 2).map((restaurant) => (
                  <RestaurantCard
                    key={restaurant.id}
                    restaurant={restaurant}
                    isSelected={selectedRestaurantId === restaurant.id}
                    onSelect={onSelectRestaurant}
                  />
                ))}
              </div>
            ) : null}

            {message.dishes && message.dishes.length > 0 ? (
              <div className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 pt-1">
                {message.dishes.map((dish) => (
                  <FoodCard
                    key={dish.id}
                    dish={dish}
                    quantityInCart={cartQuantityByDishId[dish.id] ?? 0}
                    onAdd={onAddDish}
                    onIncrement={onIncrementDish}
                    onDecrement={onDecrementDish}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {!message.isStreaming && message.suggestions && message.suggestions.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-0.5">
            {message.suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSuggestion(suggestion)}
                className={cn(
                  "rounded-full border border-border bg-surface px-3.5 py-2 text-[13px] text-muted-foreground shadow-soft",
                  "transition-all duration-200 hover:border-accent/40 hover:bg-accent-soft hover:text-accent-dark active:scale-[0.97] cursor-pointer",
                )}
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}
