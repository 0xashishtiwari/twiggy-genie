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

interface CartPanelProps {
  restaurants: Restaurant[];
  dishes: Dish[];
  onPreviewOrder: () => void;
  onBrowsePopular: () => void;
  onChangeRestaurant: (restaurant: Restaurant) => void;
  compact?: boolean;
}

/**
 * Backend-cart panel (dark dashboard theme). Items, prices and
 * subtotal come from GET /api/cart; quantity edits go through the
 * cart API. Delivery fee and total are shown only in the backend
 * checkout preview (never computed here).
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
    <div className="flex h-full flex-col text-foreground">
      <div className="flex items-center justify-between px-5 pt-6">
        <div>
          <h2 className="flex items-center gap-2 text-[19px] font-extrabold tracking-tight">
            Your cart
            {count > 0 ? (
              <span className="rounded-full bg-forest px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-white">
                {count}
              </span>
            ) : null}
          </h2>
          <p className="pt-0.5 text-[12px] text-muted-foreground">
            {count === 0
              ? "Nothing here yet"
              : `${count} item${count === 1 ? "" : "s"} · review anytime`}
          </p>
        </div>
        <span className="flex size-11 items-center justify-center rounded-2xl bg-muted text-accent ring-1 ring-border">
          <ShoppingBag className="size-5" aria-hidden />
        </span>
      </div>

      {app.cartError ? (
        <div className="mx-5 mt-4 rounded-2xl border border-red-400/25 bg-red-500/10 px-4 py-3">
          <p className="text-[13px] leading-relaxed text-[#b3261e]">
            {app.cartError}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => app.refetchCart()}
              className="cursor-pointer text-[12px] font-medium text-[#b3261e] underline underline-offset-2"
            >
              Retry loading cart
            </button>
            {app.cartError.includes("another restaurant") ? (
              <button
                type="button"
                onClick={() => void app.clearCart().catch(() => undefined)}
                className="cursor-pointer text-[12px] font-medium text-[#b3261e] underline underline-offset-2"
              >
                Clear cart to switch restaurant
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {restaurant ? (
        <div className="px-5 pt-4">
          <div className="rounded-[20px] border border-border bg-muted p-3.5">
            <div className="flex items-center gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <UtensilsCrossed className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-[14px] font-semibold text-foreground">
                  {restaurant.name}
                </p>
                <p className="flex items-center gap-1 pt-0.5 text-[12px] text-muted-foreground">
                  <Clock className="size-3 shrink-0" aria-hidden />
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
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-[12px] font-semibold text-accent ring-1 ring-border transition hover:bg-accent-soft"
              >
                Change
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform",
                    pickerOpen && "rotate-180",
                  )}
                  aria-hidden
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
                            className="flex w-full cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-left text-[13px] text-foreground transition hover:bg-muted"
                          >
                            <span>
                              <span className="font-medium">{option.name}</span>
                              <span className="block text-[11px] text-muted-foreground">
                                {option.cuisines.join(" · ")} · {option.area}
                                {option.isOpen ? "" : " · Closed"}
                              </span>
                            </span>
                            <span className="text-[12px] text-[#9a5a2e]">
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
            <Loader2 className="size-4 animate-spin text-accent" aria-hidden />{" "}
            Loading your cart…
          </p>
        ) : app.cartLoadError && lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="flex size-16 items-center justify-center rounded-full border border-red-400/25 bg-red-500/10 text-[#b3261e]">
              <ShoppingBag className="size-6" aria-hidden />
            </span>
            <p className="pt-4 text-[15px] font-semibold text-foreground">
              We couldn&apos;t load your cart
            </p>
            <p className="max-w-[260px] pt-1 text-[13px] leading-relaxed text-muted-foreground">
              {app.cartLoadError}
            </p>
            <Button
              size="sm"
              className="mt-4 rounded-full bg-forest font-bold text-white hover:bg-accent-dark"
              onClick={() => app.refetchCart()}
            >
              Retry
            </Button>
          </div>
        ) : lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="relative flex size-20 items-center justify-center rounded-full border border-dashed border-accent/40 bg-accent-soft/50 text-accent">
              <ShoppingBag className="size-8" aria-hidden />
              <span
                className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full bg-forest text-[11px] font-extrabold text-white"
                aria-hidden
              >
                0
              </span>
            </span>
            <p className="pt-5 text-[16px] font-bold tracking-tight text-foreground">
              Your cart is empty
            </p>
            <p className="max-w-[230px] pt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              Ask Genie for a dish and it will appear here, ready to preview.
            </p>
            <Button
              size="sm"
              className="mt-5 rounded-full bg-forest font-bold text-white shadow-[0_6px_20px_rgba(47,74,58,0.25)] hover:bg-accent-dark"
              onClick={onBrowsePopular}
            >
              <Sparkles className="size-3.5" aria-hidden />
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
                    className="flex gap-3 rounded-[20px] border border-border bg-muted p-3"
                  >
                    <div className="card-texture relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl">
                      {image ? (
                        <Image
                          src={image}
                          alt={item.dishName}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : (
                        <span
                          className="font-serif text-[20px] font-semibold italic text-accent/80"
                          aria-hidden
                        >
                          {item.dishName.charAt(0)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[13.5px] font-semibold text-foreground">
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
                          className="shrink-0 cursor-pointer rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-[#b3261e]"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                      <p className="text-[12px] text-muted-foreground">
                        {formatPrice(item.unitPrice)} each
                      </p>
                      <div className="flex items-center justify-between pt-1.5">
                        <div className="flex items-center gap-1 rounded-full bg-muted p-0.5 ring-1 ring-border">
                          <button
                            type="button"
                            aria-label={`One less ${item.dishName}`}
                            onClick={() =>
                              void app
                                .updateQuantity(item.dishId, item.quantity - 1)
                                .catch(() => undefined)
                            }
                            className="flex size-7 cursor-pointer items-center justify-center rounded-full text-foreground transition hover:bg-forest hover:text-white"
                          >
                            <Minus className="size-3.5" aria-hidden />
                          </button>
                          <motion.span
                            key={item.quantity}
                            initial={{ scale: 0.75, opacity: 0.4 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.15 }}
                            className="min-w-6 text-center text-[13px] font-bold tabular-nums text-foreground"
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
                            className="flex size-7 cursor-pointer items-center justify-center rounded-full text-foreground transition hover:bg-forest hover:text-white"
                          >
                            <Plus className="size-3.5" aria-hidden />
                          </button>
                        </div>
                        <span className="text-[14px] font-bold tabular-nums text-foreground">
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
              <Bike className="size-3.5 text-accent" aria-hidden />
              Add {formatPrice(toFreeDelivery)} more for free delivery
            </p>
          ) : (
            <p className="flex items-center gap-1.5 pb-3 text-[12px] font-semibold text-accent">
              <Bike className="size-3.5" aria-hidden />
              You unlocked free delivery
            </p>
          )}

          <dl className="space-y-1.5 text-[13.5px]">
            <div className="flex justify-between text-[15px] font-bold text-foreground">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(subtotal)}</dd>
            </div>
          </dl>
          <p className="pt-1 text-[12px] text-muted-foreground">
            Delivery fee &amp; total are confirmed in your order preview.
          </p>

          <p className="flex items-start gap-1.5 pt-3 text-[11.5px] leading-relaxed text-muted-foreground">
            <MapPin
              className="mt-0.5 size-3 shrink-0 text-accent"
              aria-hidden
            />
            <span className="line-clamp-1">{app.user.address}</span>
          </p>

          <Button
            size="lg"
            className="mt-3.5 w-full rounded-full bg-forest font-bold text-white shadow-[0_8px_24px_rgba(47,74,58,0.25)] hover:bg-accent-dark"
            onClick={onPreviewOrder}
          >
            Preview Order · {formatPrice(subtotal)}
          </Button>
          <p className="pt-2.5 text-center text-[11px] text-muted-foreground/80">
            Nothing is charged until you approve the preview
          </p>
        </div>
      ) : compact ? null : null}

      {lines.length > 0 && compact ? <span className="hidden" /> : null}
    </div>
  );
}

export function CartCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close cart"
      className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-muted text-foreground/70 ring-1 ring-border transition hover:text-foreground"
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}
