"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowUpRight, Check, Clock, MapPin, Star } from "lucide-react";
import type { Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

interface RestaurantCardProps {
  restaurant: Restaurant;
  isSelected?: boolean;
  onSelect?: (restaurant: Restaurant) => void;
}

export function RestaurantCard({
  restaurant,
  isSelected = false,
  onSelect,
}: RestaurantCardProps) {
  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => onSelect?.(restaurant)}
      aria-pressed={isSelected}
      className={cn(
        "group relative flex w-full cursor-pointer items-center gap-4 rounded-2xl border bg-surface p-3.5 text-left shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lift",
        isSelected
          ? "border-primary ring-4 ring-primary/15"
          : "border-border",
        !restaurant.isOpen && "opacity-75",
      )}
    >
      <div className="card-texture relative size-[76px] shrink-0 overflow-hidden rounded-[18px]">
        {restaurant.image ? (
          <Image
            src={restaurant.image}
            alt={restaurant.name}
            fill
            sizes="76px"
            className={cn(
              "object-cover transition-transform duration-500 group-hover:scale-[1.06]",
              !restaurant.isOpen && "saturate-50",
            )}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center">
            <span
              className="font-serif text-[26px] font-semibold italic text-primary/70"
              aria-hidden
            >
              {restaurant.name.charAt(0)}
            </span>
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <h4 className="truncate font-serif text-[17px] font-semibold tracking-tight text-foreground">
            {restaurant.name}
          </h4>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
              restaurant.isOpen
                ? "bg-success-soft text-success ring-1 ring-success/30"
                : "bg-muted text-foreground-muted ring-1 ring-border",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                restaurant.isOpen ? "bg-success" : "bg-border-strong",
              )}
              aria-hidden
            />
            {restaurant.isOpen ? "Open now" : "Closed"}
          </span>
        </div>
        <p className="truncate text-[13px] text-foreground-muted">
          {restaurant.cuisines.join(" · ")}
        </p>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 pt-0.5 text-[12px] text-foreground-muted">
          <span className="inline-flex items-center gap-1 font-bold text-foreground">
            <Star
              className="size-3.5 fill-warning text-warning"
              aria-hidden
            />
            {restaurant.rating}
            {restaurant.ratingCount !== undefined ? (
              <span className="font-normal text-foreground-muted">
                ({restaurant.ratingCount.toLocaleString("en-IN")})
              </span>
            ) : null}
          </span>
          {restaurant.etaMinutes ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {restaurant.etaMinutes}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            {restaurant.area}
          </span>
        </div>
      </div>

      {isSelected ? (
        <span className="flex shrink-0 items-center gap-1.5 self-start rounded-full bg-gradient-to-r from-primary to-primary-hover px-2.5 py-1 text-[11px] font-bold text-primary-foreground shadow-lift sm:self-center">
          <Check className="size-3" aria-hidden />
          <span className="hidden sm:inline">Selected</span>
        </span>
      ) : (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground-muted shadow-xs transition-all duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      )}
    </motion.button>
  );
}
