"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowRight, Clock, Star } from "lucide-react";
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
      className={cn(
        "group flex w-full items-center gap-3.5 rounded-card border bg-surface p-3 text-left shadow-soft transition-all duration-200 hover:shadow-lift cursor-pointer",
        isSelected
          ? "border-accent/50 ring-2 ring-accent/15"
          : "border-border hover:border-muted-dark",
      )}
    >
      <div className="relative size-[72px] shrink-0 overflow-hidden rounded-[18px] bg-muted">
        <Image
          src={restaurant.image}
          alt={restaurant.name}
          fill
          sizes="72px"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
        />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <h4 className="truncate text-[15px] font-medium text-foreground">
            {restaurant.name}
          </h4>
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              restaurant.isOpen ? "bg-[#1a7a34]" : "bg-muted-foreground/50",
            )}
            aria-label={restaurant.isOpen ? "Open now" : "Closed"}
          />
        </div>
        <p className="truncate text-[13px] text-muted-foreground">
          {restaurant.cuisines.join(" · ")}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <Star className="size-3.5 fill-accent text-accent" />
            {restaurant.rating}
            <span className="font-normal text-muted-foreground">
              ({restaurant.ratingCount.toLocaleString("en-IN")})
            </span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            {restaurant.etaMinutes}
          </span>
          <span>{restaurant.area}</span>
          {!restaurant.isOpen ? (
            <span className="font-medium text-muted-foreground">Closed now</span>
          ) : null}
        </div>
      </div>

      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-all duration-200 group-hover:bg-accent-soft group-hover:text-accent-dark">
        <ArrowRight className="size-4" />
      </span>
    </motion.button>
  );
}
