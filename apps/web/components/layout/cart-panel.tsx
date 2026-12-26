"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bike,
  ChevronDown,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { Dish, Restaurant } from "@/lib/types";
import { FREE_DELIVERY_THRESHOLD } from "@/lib/cart-utils";
import { useApp } from "@/lib/store/app-context";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PixelStrip } from "@/components/landing/pixel-field";

interface CartPanelProps {
  restaurants: Restaurant[];
  dishes: Dish[];
  onPreviewOrder: () => void;
  onBrowsePopular: () => void;
  onChangeRestaurant: (restaurant: Restaurant) => void;
  compact?: boolean;
}

/**
 * Backend-cart panel. Items, prices and subtotal come from
 * GET /api/cart; quantity edits go through the cart API. Delivery
 * fee and total are shown only in the backend checkout preview
 * (never computed here).
 */
export function CartPanel({
  restaurants,
  dishes,
  onPreviewOrder,
  onBrowsePopular,
  onChangeRestaurant,
  compact = false,
}: CartPanelProps) {
  const app = useApp();
  const [pickerOpen, setPickerOpen] = useState(false);

  const cart = app.cart;
  const lines = cart?.items ?? [];
  const restaurant = cart?.restaurant ?? null;
  const subtotal = cart?.subtotal ?? 0;
  const count = cart?.totalItemCount ?? 0;
  const toFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);

  const dishImage = (dishId: string) =>
    dishes.find((d) => d.id === dishId)?.image;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pt-5">
        <div>
          <h2 className="font-serif text-[20px] font-semibold italic tracking-tight text-foreground">
            Your cart
          </h2>
          <p className="text-[12px] text-muted-foreground">
            {count === 0
              ? "Nothing here yet"
              : `${count} item${count === 1 ? "" : "s"} · review anytime`}
          </p>
        </div>
        <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent-dark">
          <ShoppingBag className="size-[18px]" />
        </span>
      </div>

      {app.cartError ? (
        <div className="mx-5 mt-4 rounded-2xl bg-[#fdf0ef] px-4 py-3">
          <p className="text-[13px] leading-relaxed text-[#b3261e]">
            {app.cartError}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => app.refetchCart()}
              className="text-[12px] font-medium text-[#b3261e] underline underline-offset-2 cursor-pointer"
            >
              Retry loading cart
            </button>
            {app.cartError.includes("another restaurant") ? (
              <button
                type="button"
                onClick={() => void app.clearCart().catch(() => undefined)}
                className="text-[12px] font-medium text-[#b3261e] underline underline-offset-2 cursor-pointer"
              >
                Clear cart to switch restaurant
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {restaurant ? (
        <div className="px-5 pt-4">
          <div className="rounded-card border border-border bg-background/60 p-3">
            <div className="flex items-center gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <UtensilsCrossed className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-[14px] font-medium text-foreground">
                  {restaurant.name}
                </p>
                <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
                  <Clock className="size-3 shrink-0" />
                  <span className="truncate">
                    {restaurant.isAvailable ? "Open now" : "Closed"} ·{" "}
                    {restaurant.city}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                aria-expanded={pickerOpen}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-[12px] font-medium text-accent-dark shadow-soft transition hover:bg-accent-soft cursor-pointer"
              >
                Change
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform",
                    pickerOpen && "rotate-180",
                  )}
                />
              </button>
            </div>

            <AnimatePresence initial={false}>
              {pickerOpen ? (
                <motion.ul
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-1 pt-3">
                    {restaurants
                      .filter((r) => r.id !== restaurant.id)
                      .map((option) => (
                        <li key={option.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onChangeRestaurant(option);
                              setPickerOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left text-[13px] text-foreground transition hover:bg-muted cursor-pointer"
                          >
                            <span>
                              <span className="font-medium">{option.name}</span>
                              <span className="block text-[11px] text-muted-foreground">
                                {option.cuisines.join(" · ")} · {option.area}
                                {option.isOpen ? "" : " · Closed"}
                              </span>
                            </span>
                            <span className="text-[12px] text-muted-foreground">
                              ★ {option.rating}
                            </span>
                          </button>
                        </li>
                      ))}
                  </div>
                </motion.ul>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {app.cartLoading && lines.length === 0 ? (
          <p className="flex items-center gap-2 pt-6 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading your cart…
          </p>
        ) : app.cartLoadError && lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-[#fdf0ef] text-[#b3261e]">
              <ShoppingBag className="size-6" />
            </span>
            <p className="pt-4 text-[15px] font-medium text-foreground">
              We couldn&apos;t load your cart
            </p>
            <p className="max-w-[260px] pt-1 text-[13px] leading-relaxed text-muted-foreground">
              {app.cartLoadError}
            </p>
            <Button
              variant="soft"
              size="sm"
              className="mt-4 rounded-full"
              onClick={() => app.refetchCart()}
            >
              Retry
            </Button>
          </div>
        ) : lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShoppingBag className="size-6" />
            </span>
            <p className="pt-4 text-[15px] font-medium text-foreground">
              Your cart is empty
            </p>
            <p className="max-w-[220px] pt-1 text-[13px] leading-relaxed text-muted-foreground">
              Ask Genie for a dish and it will appear here.
            </p>
            <Button
              variant="soft"
              size="sm"
              className="mt-4 rounded-full"
              onClick={onBrowsePopular}
            >
              <Sparkles className="size-3.5" />
              Browse popular dishes
            </Button>
          </div>
        ) : (
          <ul className="space-y-2.5">
            <AnimatePresence initial={false}>
              {lines.map((item) => {
                const image = dishImage(item.dishId);
                return (
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 24, height: 0, marginBottom: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="flex gap-3 rounded-card border border-border bg-surface p-3 shadow-soft"
                  >
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-[16px] bg-muted">
                      {image ? (
                        <Image
                          src={image}
                          alt={item.dishName}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center text-muted-foreground/60">
                          <UtensilsCrossed className="size-5" aria-hidden />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[13.5px] font-medium text-foreground">
                          {item.dishName}
                        </p>
                        <button
                          type="button"
                          aria-label={`Remove ${item.dishName}`}
                          onClick={() =>
                            void app
                              .removeFromCart(item.dishId)
                              .catch(() => undefined)
                          }
                          className="shrink-0 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-[#b3261e] cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <p className="text-[12px] text-muted-foreground">
                        {formatPrice(item.unitPrice)} each
                      </p>
                      <div className="flex items-center justify-between pt-1.5">
                        <div className="flex items-center gap-1 rounded-full bg-muted p-0.5">
                          <button
                            type="button"
                            aria-label={`One less ${item.dishName}`}
                            onClick={() =>
                              void app
                                .updateQuantity(item.dishId, item.quantity - 1)
                                .catch(() => undefined)
                            }
                            className="flex size-7 items-center justify-center rounded-full bg-surface text-foreground shadow-soft transition hover:bg-accent-soft cursor-pointer"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <motion.span
                            key={item.quantity}
                            initial={{ scale: 0.75, opacity: 0.4 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.15 }}
                            className="min-w-6 text-center text-[13px] font-semibold text-foreground"
                          >
                            {item.quantity}
                          </motion.span>
                          <button
                            type="button"
                            aria-label={`One more ${item.dishName}`}
                            onClick={() =>
                              void app
                                .updateQuantity(item.dishId, item.quantity + 1)
                                .catch(() => undefined)
                            }
                            className="flex size-7 items-center justify-center rounded-full bg-surface text-foreground shadow-soft transition hover:bg-accent-soft cursor-pointer"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <span className="text-[14px] font-semibold text-foreground">
                          {formatPrice(item.itemTotal)}
                        </span>
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>

      {lines.length > 0 ? (
        <div className="border-t border-border px-5 py-4">
          {toFreeDelivery > 0 ? (
            <p className="flex items-center gap-1.5 pb-3 text-[12px] text-muted-foreground">
              <Bike className="size-3.5 text-accent" />
              Add {formatPrice(toFreeDelivery)} more for free delivery
            </p>
          ) : (
            <p className="flex items-center gap-1.5 pb-3 text-[12px] font-medium text-[#1a7a34]">
              <Bike className="size-3.5" />
              You unlocked free delivery
            </p>
          )}

          <dl className="space-y-1.5 text-[13.5px]">
            <div className="flex justify-between text-[15px] font-semibold text-foreground">
              <dt>Subtotal</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
          </dl>
          <p className="pt-1 text-[12px] text-muted-foreground">
            Delivery fee &amp; total are confirmed in your order preview.
          </p>

          <p className="flex items-start gap-1.5 pt-3 text-[11.5px] leading-relaxed text-muted-foreground">
            <MapPin className="mt-0.5 size-3 shrink-0" />
            <span className="line-clamp-1">{app.user.address}</span>
          </p>

          <Button
            size="lg"
            className="mt-3.5 w-full rounded-2xl"
            onClick={onPreviewOrder}
          >
            Preview Order · {formatPrice(subtotal)}
          </Button>
          <p className="pt-2.5 text-center text-[11px] text-muted-foreground">
            Nothing is charged until you approve the preview
          </p>
        </div>
      ) : compact ? null : null}

      {lines.length > 0 && compact ? <span className="hidden" /> : null}

      <PixelStrip className="h-10 shrink-0" />
    </div>
  );
}

export function CartCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close cart"
      className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground transition hover:text-foreground cursor-pointer"
    >
      <X className="size-4" />
    </button>
  );
}
