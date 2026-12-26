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
        "group relative flex w-full cursor-pointer items-center gap-4 rounded-[24px] border bg-card-dark p-3.5 text-left shadow-[0_10px_30px_rgba(0,0,0,0.35)] transition-all duration-200 hover:-translate-y-px hover:border-pop/40",
        isSelected
          ? "border-pop/60 ring-4 ring-pop/[0.12]"
          : "border-white/[0.08]",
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
            <span className="font-serif text-[26px] font-semibold italic text-pop/70" aria-hidden>
              {restaurant.name.charAt(0)}
            </span>
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <h4 className="truncate text-[15.5px] font-semibold tracking-tight text-white">
            {restaurant.name}
          </h4>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
              restaurant.isOpen
                ? "bg-pop/15 text-pop"
                : "bg-white/[0.08] text-white/45",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                restaurant.isOpen ? "bg-pop" : "bg-white/40",
              )}
              aria-hidden
            />
            {restaurant.isOpen ? "Open now" : "Closed"}
          </span>
        </div>
        <p className="truncate text-[13px] text-white/45">
          {restaurant.cuisines.join(" · ")}
        </p>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 pt-0.5 text-[12px] text-white/45">
          <span className="inline-flex items-center gap-1 font-bold text-white">
            <Star className="size-3.5 fill-amber-300 text-amber-300" aria-hidden />
            {restaurant.rating}
            {restaurant.ratingCount !== undefined ? (
              <span className="font-normal text-white/40">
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
        <span className="flex shrink-0 items-center gap-1.5 self-start rounded-full bg-pop px-2.5 py-1 text-[11px] font-bold text-pop-ink shadow-[0_4px_14px_rgba(183,240,74,0.3)] sm:self-center">
          <Check className="size-3" aria-hidden />
          <span className="hidden sm:inline">Selected</span>
        </span>
      ) : (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/12 text-white/55 transition-all duration-200 group-hover:border-pop group-hover:bg-pop group-hover:text-pop-ink">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      )}
    </motion.button>
  );
}
