"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  Check,
  Clock3,
  Flame,
  Loader2,
  Minus,
  Plus,
  Star,
  UtensilsCrossed,
} from "lucide-react";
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

/**
 * Recommendation card with consistent height: fixed-height image
 * area with an honest placeholder (no fabricated photos), two-line
 * clamped title, aligned meta/footer rows via mt-auto, and explicit
 * pending/unavailable states. All values come from backend records.
 * Fluid width (`w-full`) so it works in the responsive grid the
 * chat renders instead of its own fixed track size.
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
      className="group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-border bg-cream shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-lift"
    >
      <div className="card-texture relative h-32 shrink-0 overflow-hidden">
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
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-white/70 text-accent/50 shadow-soft">
              <UtensilsCrossed className="size-5" aria-hidden />
            </span>
          </span>
        )}
        {dish.isPopular ? (
          <Badge className="absolute left-3 top-3 bg-spice text-white shadow-soft">
            Popular
          </Badge>
        ) : null}
        <div
          className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-white/95 py-1 pl-1.5 pr-2.5 shadow-soft"
          aria-label={vegLabel}
        >
          <VegDot vegetarian={dish.isVegetarian} />
          <span className="text-[10px] font-semibold tracking-wide text-neutral-700">
            {vegLabel}
          </span>
        </div>
        {dish.spiceLevel ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-neutral-950/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            <Flame className="size-3 text-spice-soft" aria-hidden />
            {dish.spiceLevel}
          </span>
        ) : null}
        {unavailable ? (
          <span className="absolute inset-x-0 bottom-0 bg-neutral-950/70 py-1.5 text-center text-[11px] font-semibold tracking-wide text-white">
            Currently unavailable
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {dish.restaurantName ? (
          <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.1em] text-accent">
            {dish.restaurantName}
          </p>
        ) : null}

        <h4 className="line-clamp-2 min-h-[42px] pt-1 text-[15px] font-semibold leading-snug text-foreground">
          {dish.name}
        </h4>

        {dish.description ? (
          <p className="line-clamp-2 pt-1 text-[12.5px] leading-relaxed text-muted-foreground">
            {dish.description}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-[11.5px] text-muted-foreground">
          {dish.rating > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
              <Star className="size-3.5 fill-spice text-spice" aria-hidden />
              {dish.rating.toFixed(1)}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3.5" aria-hidden />
            {dish.prepMinutes} min
          </span>
          {dish.calories ? <span>{dish.calories} kcal</span> : null}
          {dish.jainFriendly ? (
            <Badge className="bg-accent-soft text-accent-dark">Jain</Badge>
          ) : null}
          {dish.allergens.length > 0 ? (
            <Badge className="max-w-full bg-spice-soft text-spice">
              Contains {dish.allergens.join(", ")}
            </Badge>
          ) : null}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="text-[16px] font-bold tracking-tight text-foreground">
            {formatPrice(dish.price)}
          </span>

          {unavailable ? (
            <span className="inline-flex h-9 items-center rounded-full bg-muted px-3.5 text-[12px] font-medium text-muted-foreground">
              Unavailable
            </span>
          ) : quantityInCart > 0 && onIncrement && onDecrement ? (
            <div className="flex items-center gap-0.5 rounded-full bg-forest p-1 shadow-soft">
              <button
                type="button"
                aria-label={`Remove one ${dish.name}`}
                disabled={pending}
                onClick={() => onDecrement(dish)}
                className="flex size-7 items-center justify-center rounded-full text-white transition hover:bg-white/15 disabled:opacity-50 cursor-pointer"
              >
                <Minus className="size-3.5" />
              </button>
              <motion.span
                key={quantityInCart}
                initial={{ scale: 0.8, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.15 }}
                className="min-w-6 text-center text-sm font-bold text-white"
                aria-live="polite"
              >
                {quantityInCart}
              </motion.span>
              <button
                type="button"
                aria-label={`Add one more ${dish.name}`}
                disabled={pending}
                onClick={() => onIncrement(dish)}
                className="flex size-7 items-center justify-center rounded-full text-white transition hover:bg-white/15 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="size-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={pending}
              aria-busy={pending}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-all duration-200 active:scale-95 cursor-pointer disabled:cursor-wait",
                justAdded
                  ? "bg-accent text-white"
                  : "bg-forest text-white shadow-[0_4px_14px_rgba(38,53,43,0.35)] hover:bg-accent-dark disabled:opacity-70",
              )}
            >
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Adding…
                </>
              ) : justAdded ? (
                <>
                  <Check className="size-4" /> Added
                </>
              ) : (
                <>
                  <Plus className="size-4" /> Add
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
