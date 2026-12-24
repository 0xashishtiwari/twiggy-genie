"use client";

import { useEffect } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Loader2, MapPin, ShieldCheck, X } from "lucide-react";
import type { Dish, Order, Restaurant } from "@/lib/types";
import {
  cartSubtotal,
  deliveryFeeFor,
  resolveCartItems,
} from "@/lib/cart-utils";
import { placeOrder } from "@/lib/api/services";
import { useApp } from "@/lib/store/app-context";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const previewSchema = z.object({
  address: z.string().trim().min(8, "Please add a delivery address"),
  instructions: z.string().trim().max(200, "Keep it under 200 characters").optional(),
});

type PreviewValues = z.infer<typeof previewSchema>;

interface PreviewOrderModalProps {
  open: boolean;
  restaurants: Restaurant[];
  dishes: Dish[];
  onClose: () => void;
  onPlaced: (order: Order) => void;
}

export function PreviewOrderModal({
  open,
  restaurants,
  dishes,
  onClose,
  onPlaced,
}: PreviewOrderModalProps) {
  const app = useApp();
  const lines = resolveCartItems(app.cartItems, dishes);
  const restaurant = restaurants.find((r) => r.id === app.selectedRestaurantId);
  const subtotal = cartSubtotal(lines);
  const deliveryFee = deliveryFeeFor(subtotal, restaurant);
  const total = subtotal + deliveryFee;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PreviewValues>({
    resolver: zodResolver(previewSchema),
    defaultValues: { address: app.user.address, instructions: "" },
  });

  useEffect(() => {
    if (open) reset({ address: app.user.address, instructions: "" });
  }, [open, app.user.address, reset]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const mutation = useMutation({
    mutationFn: (values: PreviewValues) =>
      placeOrder({
        restaurantId: restaurant?.id ?? "",
        restaurantName: restaurant?.name ?? "Restaurant",
        items: lines.map((l) => ({
          dishId: l.dish.id,
          name: l.dish.name,
          price: l.dish.price,
          quantity: l.quantity,
          image: l.dish.image,
        })),
        subtotal,
        deliveryFee,
        total,
        address: values.address,
      }),
    onSuccess: (order) => {
      app.addOrder(order);
      app.clearCart();
      onPlaced(order);
      reset({ address: app.user.address, instructions: "" });
    },
  });

  const inputClass =
    "w-full rounded-[18px] border border-border bg-background/60 px-4 py-3 text-[14px] text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-accent/40 focus:bg-surface focus:ring-4 focus:ring-accent/10";

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/25 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Preview your order"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-[520px] overflow-y-auto rounded-t-[28px] bg-surface p-6 shadow-pop sm:rounded-[28px] sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-[24px] font-semibold italic tracking-tight text-foreground">
                  Preview your order
                </h2>
                <p className="pt-0.5 text-[13px] text-muted-foreground">
                  Review everything below. Nothing is placed until you tap confirm.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {restaurant ? (
              <div className="mt-5 flex items-center gap-3 rounded-card bg-muted/60 p-3">
                <div className="relative size-11 shrink-0 overflow-hidden rounded-2xl bg-muted">
                  <Image
                    src={restaurant.image}
                    alt={restaurant.name}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                </div>
                <div className="leading-tight">
                  <p className="text-[14px] font-medium text-foreground">{restaurant.name}</p>
                  <p className="text-[12px] text-muted-foreground">
                    Arriving in {restaurant.etaMinutes} · {restaurant.cuisines.join(" · ")}
                  </p>
                </div>
              </div>
            ) : null}

            <ul className="mt-4 space-y-2.5">
              {lines.map(({ dish, quantity }) => (
                <li key={dish.id} className="flex items-center gap-3">
                  <div className="relative size-11 shrink-0 overflow-hidden rounded-[14px] bg-muted">
                    <Image src={dish.image} alt={dish.name} fill sizes="44px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-[14px] font-medium text-foreground">{dish.name}</p>
                    <p className="text-[12px] text-muted-foreground">
                      {formatPrice(dish.price)} × {quantity}
                    </p>
                  </div>
                  <span className="text-[14px] font-medium text-foreground">
                    {formatPrice(dish.price * quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="mt-5 space-y-3" noValidate>
              <div>
                <label htmlFor="preview-address" className="pb-1.5 block text-[13px] font-medium text-foreground">
                  <MapPin className="mr-1 inline size-3.5 text-accent" />
                  Delivery address
                </label>
                <textarea
                  id="preview-address"
                  rows={2}
                  placeholder="Where should Genie deliver?"
                  className={cn(inputClass, "resize-none")}
                  {...register("address")}
                />
                {errors.address ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">{errors.address.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="preview-instructions" className="pb-1.5 block text-[13px] font-medium text-foreground">
                  Note for the kitchen <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <input
                  id="preview-instructions"
                  placeholder="Less spicy, extra napkins, and so on"
                  className={inputClass}
                  {...register("instructions")}
                />
                {errors.instructions ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">{errors.instructions.message}</p>
                ) : null}
              </div>

              <dl className="space-y-1.5 rounded-card bg-muted/60 p-4 text-[13.5px]">
                <div className="flex justify-between text-muted-foreground">
                  <dt>Subtotal</dt>
                  <dd>{formatPrice(subtotal)}</dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>Delivery fee</dt>
                  <dd>{deliveryFee === 0 ? "Free" : formatPrice(deliveryFee)}</dd>
                </div>
                <div className="flex justify-between pt-1 text-[15px] font-semibold text-foreground">
                  <dt>Total to pay</dt>
                  <dd>{formatPrice(total)}</dd>
                </div>
              </dl>

              {mutation.isError ? (
                <p className="rounded-2xl bg-[#fdf0ef] px-4 py-3 text-[13px] text-[#b3261e]">
                  That did not go through. Please try again in a moment.
                </p>
              ) : null}

              <Button type="submit" size="lg" className="w-full rounded-2xl" disabled={mutation.isPending || lines.length === 0}>
                {mutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Placing your order…
                  </>
                ) : (
                  <>
                    <Check className="size-4" /> Confirm and place order · {formatPrice(total)}
                  </>
                )}
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] text-muted-foreground">
                <ShieldCheck className="size-3.5 text-accent" />
                Orders go through only when you tap confirm.
              </p>
            </form>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
