"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bike,
  Check,
  Clock3,
  MapPin,
  RotateCcw,
  Store,
} from "lucide-react";
import { GenieLogo } from "@/components/ui/genie-logo";
import type { ChatMessage, Dish, Restaurant } from "@/lib/types";
import { FoodCard } from "@/components/cards/food-card";
import { RestaurantCard } from "@/components/cards/restaurant-card";
import { groupDishesByRestaurant } from "@/lib/recommendations";
import { formatPrice } from "@/lib/utils";
import {
  cleanChatText,
  formatExpiry,
  parsePlacedOrder,
  parsePreviewText,
  type PlacedOrderInfo,
  type PreviewTextInfo,
} from "@/lib/chat-display";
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

/**
 * Compact receipt for an order-placed reply. The raw backend text
 * ("Order ID: 58417a1d-…, status: PLACED, total ₹686") is parsed
 * into a short id + status pill + bold total — never shown raw.
 */
function OrderPlacedReceipt({ info }: { info: PlacedOrderInfo }) {
  return (
    <div className="w-full max-w-[560px] overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
      <div
        className="h-1 bg-gradient-to-r from-primary-hover via-warning to-primary"
        aria-hidden
      />
      <div className="p-4">
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
          Order placed
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
          <p className="font-serif text-[20px] font-semibold leading-tight text-foreground">
            {info.shortId || "Your order"}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-success ring-1 ring-success/30">
            <Check className="size-3" aria-hidden /> {info.status}
          </span>
        </div>

        {info.total !== null ? (
          <div className="mt-3 flex items-baseline justify-between border-t border-border pt-3">
            <span className="text-[13px] font-medium text-foreground-muted">
              Total amount
            </span>
            <span className="text-[18px] font-extrabold tabular-nums text-foreground">
              {formatPrice(info.total)}
            </span>
          </div>
        ) : null}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-foreground-muted">
            You can track it anytime.
          </p>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-primary-hover px-4 py-2 text-[13px] font-bold text-primary-foreground shadow-lift transition hover:from-primary-hover hover:to-primary active:scale-[0.98]"
          >
            Track Order
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Receipt rendering of a plain-text order preview (when no
 * structured preview card is attached to the message).
 */
function PreviewTextReceipt({ info }: { info: PreviewTextInfo }) {
  const expired =
    info.expiresAt !== null &&
    !Number.isNaN(new Date(info.expiresAt).getTime()) &&
    new Date(info.expiresAt).getTime() <= Date.now();
  return (
    <div className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-border bg-surface shadow-lift">
      <div
        className="h-1 bg-gradient-to-r from-primary-hover via-warning to-primary"
        aria-hidden
      />
      <div className="px-5 pt-4">
        <div className="flex items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xs">
            <Store className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
              Order preview
            </p>
            {info.restaurantName ? (
              <p className="truncate pt-0.5 font-serif text-[19px] font-semibold leading-tight text-foreground">
                {info.restaurantName}
              </p>
            ) : null}
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-1 text-[12px] font-medium text-foreground-muted">
              {info.expiresAt ? (
                <span className="inline-flex items-center gap-1">
                  <Clock3
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden
                  />
                  {expired ? "Expired" : formatExpiry(info.expiresAt)}
                </span>
              ) : null}
              {info.estimatedDeliveryMinutes !== null ? (
                <span className="inline-flex items-center gap-1">
                  <Bike
                    className="size-3.5 text-primary"
                    aria-hidden
                  />
                  ~{info.estimatedDeliveryMinutes} min
                </span>
              ) : null}
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 py-4">
        <ul className="space-y-2.5">
          {info.items.map((item) => (
            <li
              key={`${item.name}-${item.unitPrice}`}
              className="flex items-baseline justify-between gap-3 text-[13.5px]"
            >
              <span className="min-w-0">
                <span className="font-medium text-foreground-secondary">{item.name}</span>
                <span className="whitespace-nowrap text-foreground-muted">
                  {" "}
                  × {item.quantity} · {formatPrice(item.unitPrice)}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-foreground">
                {formatPrice(item.itemTotal)}
              </span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-1.5 border-t border-border pt-3.5 text-[13px]">
          {info.subtotal !== null ? (
            <div className="flex justify-between text-foreground-muted">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(info.subtotal)}</dd>
            </div>
          ) : null}
          {info.deliveryFee !== null ? (
            <div className="flex justify-between text-foreground-muted">
              <dt>Delivery fee</dt>
              <dd className="tabular-nums">
                {info.deliveryFee === 0
                  ? "Free"
                  : formatPrice(info.deliveryFee)}
              </dd>
            </div>
          ) : null}
        </dl>
        {info.total !== null ? (
          <div className="mt-3 flex items-baseline justify-between border-t border-border pt-3">
            <span className="text-[14px] font-extrabold text-foreground">
              Total
            </span>
            <span className="text-[20px] font-extrabold tracking-tight tabular-nums text-foreground">
              {formatPrice(info.total)}
            </span>
          </div>
        ) : null}

        {info.deliveryAddress ? (
          <p className="flex items-start gap-1.5 pt-3 text-[12.5px] text-foreground-muted">
            <MapPin
              className="mt-0.5 size-3.5 shrink-0 text-primary"
              aria-hidden
            />
            <span className="line-clamp-2">{info.deliveryAddress}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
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
          <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-gradient-to-br from-primary to-primary-hover px-4 py-2.5 text-[14px] font-normal leading-6 text-primary-foreground shadow-lift">
            {message.content}
          </div>
          <p className="pt-1.5 text-right text-[11px] tabular-nums text-foreground-muted">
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

  // Presentation-only parsing of settled assistant text: placed
  // orders and order previews become receipt cards instead of raw
  // backend strings with UUIDs / ISO timestamps.
  const placedOrder =
    !message.isStreaming && message.content
      ? parsePlacedOrder(message.content)
      : null;
  const previewText =
    !message.isStreaming && message.content && !message.preview
      ? parsePreviewText(message.content)
      : null;
  const hasStructuredPreview = Boolean(message.preview);
  const previewLikeText =
    hasStructuredPreview &&
    !message.isStreaming &&
    /order preview|expires at/i.test(message.content);
  const cleanedContent = message.content
    ? cleanChatText(message.content)
    : "";

  return (
    <motion.div {...rise} className="flex gap-3 sm:gap-3.5">
      <div
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-xs ring-1 ring-border sm:size-10"
        aria-hidden
      >
        <GenieLogo className="size-5" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2 pb-1.5">
          <span className="text-[13px] font-extrabold tracking-tight text-foreground">
            Genie
          </span>
          <span className="text-[11px] tabular-nums text-foreground-muted">
            {formatTime(message.createdAt)}
          </span>
          {message.isStreaming ? (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-bold text-primary ring-1 ring-border">
              Typing…
            </span>
          ) : null}
        </p>

        <div className="space-y-3.5">
          {message.toolSteps && message.toolSteps.length > 0 ? (
            <ToolActivity steps={message.toolSteps} />
          ) : null}

          {placedOrder ? (
            <>
              <p className="max-w-[680px] text-[14px] font-normal leading-6 text-foreground-secondary">
                Order placed successfully — here&apos;s your receipt.
              </p>
              <OrderPlacedReceipt info={placedOrder} />
            </>
          ) : previewText ? (
            <PreviewTextReceipt info={previewText} />
          ) : previewLikeText ? null : message.content ? (
            <p className="max-w-[680px] whitespace-pre-wrap break-words text-[14px] font-normal leading-6 text-foreground-secondary">
              {cleanedContent}
              {message.isStreaming ? (
                <span className="ml-1.5 inline-block h-4 w-[3px] translate-y-0.5 animate-pulse rounded-full bg-primary align-baseline" />
              ) : null}
            </p>
          ) : message.isStreaming && !message.toolSteps?.length ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-3 shadow-xs">
              <span className="text-[12.5px] font-medium text-foreground-muted">
                Genie is thinking
              </span>
              <span className="ml-1 flex items-center gap-1" aria-hidden>
                <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
                <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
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
            <div className="flex max-w-[560px] items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive-soft px-4 py-3.5">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-destructive text-[12px] font-extrabold text-primary-foreground">
                !
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] leading-relaxed text-destructive">
                  {cleanChatText(message.errorMessage)}
                </p>
                {onRetry ? (
                  <button
                    type="button"
                    onClick={() => onRetry(message)}
                    className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[12px] font-bold text-destructive ring-1 ring-destructive/30 transition hover:bg-destructive/10 active:scale-[0.97]"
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
                  <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-foreground-muted">
                    <Store className="size-3.5 text-primary" aria-hidden />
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
                        <span className="font-serif text-[17px] font-semibold tracking-tight text-foreground">
                          {group.restaurantName}
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-primary ring-1 ring-border">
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
                    "cursor-pointer rounded-full border border-border bg-surface shadow-xs",
                    "px-3.5 py-2 text-[13px] font-medium text-foreground-secondary",
                    "transition-all duration-200 hover:border-primary/40 hover:bg-muted/50 hover:text-foreground active:scale-[0.97]",
                  )}
                >
                  {cleanChatText(suggestion)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}
