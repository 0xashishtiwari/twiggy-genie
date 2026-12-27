"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check, Clock3, Flame, Loader2, Minus, Plus, Star } from "lucide-react";
import type { Dish } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { Badge, VegDot } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface FoodCardProps {
  dish: Dish;
  quantityInCart?: number;
  pending?: boolean;
  onAdd: (dish: Dish) => void;
  onIncrement?: (dish: Dish) => void;
  onDecrement?: (dish: Dish) => void;
}

/** Deterministic artwork gradients (backend dishes have no photos). */
const ART_GRADIENTS: Array<[string, string]> = [
  ["var(--color-dish-1a)", "var(--color-dish-1b)"],
  ["var(--color-dish-2a)", "var(--color-dish-2b)"],
  ["var(--color-dish-3a)", "var(--color-dish-3b)"],
  ["var(--color-dish-4a)", "var(--color-dish-4b)"],
  ["var(--color-dish-5a)", "var(--color-dish-5b)"],
  ["var(--color-dish-6a)", "var(--color-dish-6b)"],
  ["var(--color-dish-7a)", "var(--color-dish-7b)"],
  ["var(--color-dish-8a)", "var(--color-dish-8b)"],
];

function artworkFor(dish: Dish): { background: string; initials: string } {
  const seed = `${dish.id}${dish.name}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++)
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const [from, to] = ART_GRADIENTS[hash % ART_GRADIENTS.length]!;
  const initials = dish.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  return {
    background: `linear-gradient(135deg, ${from} 0%, ${to} 115%)`,
    initials: initials || "•",
  };
}

/**
 * Recommendation card (dark dashboard theme): rich gradient artwork
 * with the dish's monogram (no fabricated photos), two-line clamped
 * title, aligned meta/footer rows via mt-auto, and explicit
 * pending/unavailable states. Fluid width for the chat grid.
 */
export function FoodCard({
  dish,
  quantityInCart = 0,
  pending = false,
  onAdd,
  onIncrement,
  onDecrement,
}: FoodCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unavailable = dish.available === false;
  const art = artworkFor(dish);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (quantityInCart > 0) setJustAdded(false);
  }, [quantityInCart]);

  const handleAdd = () => {
    if (pending || unavailable) return;
    onAdd(dish);
    setJustAdded(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setJustAdded(false), 1400);
  };

  const vegLabel =
    dish.vegType === "veg" ? "Veg" : dish.vegType === "egg" ? "Egg" : "Non-veg";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lift"
    >
      <div
        className="relative h-32 shrink-0 overflow-hidden"
        style={dish.image ? undefined : { background: art.background }}
        aria-hidden={dish.image ? undefined : true}
      >
        {dish.image ? (
          <Image
            src={dish.image}
            alt={dish.name}
            fill
            sizes="(max-width: 640px) 50vw, 280px"
            className={cn(
              "object-cover transition-transform duration-500 group-hover:scale-[1.05]",
              unavailable && "opacity-60 saturate-50",
            )}
          />
        ) : (
          <>
            <span className="card-texture absolute inset-0 opacity-60" />
            <span
              className="absolute -bottom-4 right-3 select-none font-serif text-[76px] font-semibold italic leading-none text-primary-foreground/25 transition-transform duration-500 group-hover:scale-110"
              aria-hidden
            >
              {art.initials}
            </span>
            <span
              className="absolute left-4 top-1/2 size-16 -translate-y-1/2 rounded-full bg-border backdrop-blur-[2px]"
              aria-hidden
            />
          </>
        )}
        {dish.isPopular ? (
          <Badge className="absolute left-3 top-3 bg-gradient-to-r from-primary to-primary-hover font-bold text-primary-foreground shadow-lift">
            Popular
          </Badge>
        ) : null}
        <div
          className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-foreground/45 py-1 pl-1.5 pr-2.5 backdrop-blur-sm"
          aria-label={vegLabel}
        >
          <VegDot vegetarian={dish.isVegetarian} />
          <span className="text-[10px] font-semibold tracking-wide text-primary-foreground">
            {vegLabel}
          </span>
        </div>
        {dish.spiceLevel && !unavailable ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-foreground/45 px-2.5 py-1 text-[11px] font-semibold text-primary-foreground backdrop-blur-sm">
            <Flame className="size-3 text-warning" aria-hidden />
            {dish.spiceLevel}
          </span>
        ) : null}
        {unavailable ? (
          <span className="absolute inset-x-0 bottom-0 bg-foreground/65 py-1.5 text-center text-[11px] font-bold tracking-wide text-primary-foreground">
            Currently unavailable
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {dish.restaurantName ? (
          <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.12em] text-primary">
            {dish.restaurantName}
          </p>
        ) : null}

        <h4 className="line-clamp-2 min-h-[42px] pt-1 text-[15px] font-semibold leading-snug text-foreground">
          {dish.name}
        </h4>

        {dish.description ? (
          <p className="line-clamp-2 pt-1 text-[12.5px] leading-relaxed text-foreground-muted">
            {dish.description}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2.5 text-[11.5px] text-foreground-muted">
          {dish.rating > 0 ? (
            <span className="inline-flex items-center gap-1 font-bold text-foreground">
              <Star
                className="size-3.5 fill-warning text-warning"
                aria-hidden
              />
              {dish.rating.toFixed(1)}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3.5" aria-hidden />
            {dish.prepMinutes} min
          </span>
          {dish.calories ? <span>{dish.calories} kcal</span> : null}
          {dish.jainFriendly ? (
            <Badge className="bg-muted text-primary ring-1 ring-border">
              Jain
            </Badge>
          ) : null}
          {dish.allergens.length > 0 ? (
            <Badge className="max-w-full bg-warning-soft text-warning ring-1 ring-warning/30">
              Contains {dish.allergens.join(", ")}
            </Badge>
          ) : null}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-4">
          <span className="text-[17px] font-extrabold tracking-tight tabular-nums text-foreground">
            {formatPrice(dish.price)}
          </span>

          {unavailable ? (
            <span className="inline-flex h-9 items-center rounded-full bg-muted px-3.5 text-[12px] font-medium text-foreground-muted">
              Unavailable
            </span>
          ) : quantityInCart > 0 && onIncrement && onDecrement ? (
            <div className="flex items-center gap-0.5 rounded-full bg-gradient-to-r from-primary to-primary-hover p-1 shadow-lift">
              <button
                type="button"
                aria-label={`Remove one ${dish.name}`}
                disabled={pending}
                onClick={() => onDecrement(dish)}
                className="flex size-7 cursor-pointer items-center justify-center rounded-full text-primary-foreground transition hover:bg-surface/15 disabled:opacity-50"
              >
                <Minus className="size-3.5" aria-hidden />
              </button>
              <motion.span
                key={quantityInCart}
                initial={{ scale: 0.8, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.15 }}
                className="min-w-6 text-center text-sm font-extrabold tabular-nums text-primary-foreground"
                aria-live="polite"
              >
                {quantityInCart}
              </motion.span>
              <button
                type="button"
                aria-label={`Add one more ${dish.name}`}
                disabled={pending}
                onClick={() => onIncrement(dish)}
                className="flex size-7 cursor-pointer items-center justify-center rounded-full text-primary-foreground transition hover:bg-surface/15 disabled:opacity-50"
              >
                <Plus className="size-3.5" aria-hidden />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={pending}
              aria-busy={pending}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition-all duration-200 active:scale-95 disabled:cursor-wait",
                justAdded
                  ? "bg-success-soft text-success ring-1 ring-success/30"
                  : "bg-gradient-to-r from-primary to-primary-hover text-primary-foreground shadow-lift hover:from-primary-hover hover:to-primary disabled:opacity-70",
              )}
            >
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />{" "}
                  Adding…
                </>
              ) : justAdded ? (
                <>
                  <Check className="size-4" aria-hidden /> Added
                </>
              ) : (
                <>
                  <Plus className="size-4" aria-hidden /> Add
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
