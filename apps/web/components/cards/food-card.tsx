"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check, Flame, Plus } from "lucide-react";
import type { Dish } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { Badge, VegDot } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface FoodCardProps {
  dish: Dish;
  quantityInCart?: number;
  onAdd: (dish: Dish) => void;
  onIncrement?: (dish: Dish) => void;
  onDecrement?: (dish: Dish) => void;
}

export function FoodCard({
  dish,
  quantityInCart = 0,
  onAdd,
  onIncrement,
  onDecrement,
}: FoodCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const handleAdd = () => {
    onAdd(dish);
    setJustAdded(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="group w-[240px] shrink-0 snap-start overflow-hidden rounded-card border border-border bg-surface shadow-soft transition-shadow duration-300 hover:shadow-lift sm:w-[264px]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <Image
          src={dish.image}
          alt={dish.name}
          fill
          sizes="264px"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {dish.isPopular ? (
          <Badge className="absolute left-3 top-3 bg-white/95 text-accent-dark shadow-soft">
            Popular
          </Badge>
        ) : null}
        <div className="absolute right-3 top-3 rounded-full bg-white/95 p-0.5 shadow-soft">
          <VegDot vegetarian={dish.isVegetarian} />
        </div>
      </div>

      <div className="space-y-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-[15px] font-medium leading-snug text-foreground">
            {dish.name}
          </h4>
          <span className="shrink-0 text-[15px] font-semibold text-foreground">
            {formatPrice(dish.price)}
          </span>
        </div>

        <p className="line-clamp-2 min-h-[36px] text-[13px] leading-relaxed text-muted-foreground">
          {dish.description}
        </p>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          {dish.calories ? (
            <Badge className="bg-muted text-muted-foreground">
              <Flame className="size-3 text-accent" />
              {dish.calories} kcal
            </Badge>
          ) : null}
          {dish.spiceLevel ? (
            <Badge className="bg-muted text-muted-foreground">{dish.spiceLevel}</Badge>
          ) : null}
          {dish.allergens.length > 0 ? (
            <Badge className="bg-muted text-muted-foreground">
              Contains {dish.allergens.join(", ")}
            </Badge>
          ) : null}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[12px] text-muted-foreground">
            {dish.prepMinutes} min prep
          </span>

          {quantityInCart > 0 && onIncrement && onDecrement ? (
            <div className="flex items-center gap-1 rounded-full bg-accent-soft p-1">
              <button
                type="button"
                aria-label={`Remove one ${dish.name}`}
                onClick={() => onDecrement(dish)}
                className="flex size-7 items-center justify-center rounded-full text-lg leading-none text-accent-dark transition hover:bg-white cursor-pointer"
              >
                −
              </button>
              <motion.span
                key={quantityInCart}
                initial={{ scale: 0.8, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                className="min-w-5 text-center text-sm font-semibold text-accent-dark"
              >
                {quantityInCart}
              </motion.span>
              <button
                type="button"
                aria-label={`Add one more ${dish.name}`}
                onClick={() => onIncrement(dish)}
                className="flex size-7 items-center justify-center rounded-full text-lg leading-none text-accent-dark transition hover:bg-white cursor-pointer"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-all duration-200 active:scale-95 cursor-pointer",
                justAdded
                  ? "bg-[#1a7a34] text-white"
                  : "bg-accent text-white shadow-[0_4px_14px_rgba(244,119,69,0.3)] hover:bg-accent-dark",
              )}
            >
              {justAdded ? <Check className="size-4" /> : <Plus className="size-4" />}
              {justAdded ? "Added" : "Add"}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
