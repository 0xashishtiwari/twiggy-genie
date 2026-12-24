"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { RotateCcw, ShoppingBag } from "lucide-react";
import type { Order } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface OrdersViewProps {
  orders: Order[];
  onReorder: (order: Order) => void;
  onNewChat: () => void;
}

export function OrdersView({ orders, onReorder, onNewChat }: OrdersViewProps) {
  return (
    <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className="font-serif text-[28px] font-semibold italic tracking-tight text-foreground">My Orders</h1>
        <p className="pt-1 text-[14px] text-muted-foreground">
          Your recent meals, ready to reorder in one tap.
        </p>
      </motion.div>

      <div className="mt-7 space-y-4">
        {orders.length === 0 ? (
          <div className="rounded-panel border border-border bg-surface p-10 text-center shadow-soft">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShoppingBag className="size-6" />
            </span>
            <p className="pt-4 text-[15px] font-medium text-foreground">No orders yet</p>
            <p className="pt-1 text-[13px] text-muted-foreground">
              When you place an order, it will show up here.
            </p>
            <Button variant="soft" className="mt-4 rounded-full" onClick={onNewChat}>
              Start a new chat
            </Button>
          </div>
        ) : (
          orders.map((order, index) => (
            <motion.article
              key={order.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-panel border border-border bg-surface p-5 shadow-soft"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <p className="text-[15px] font-semibold text-foreground">{order.restaurantName}</p>
                  <p className="text-[12px] text-muted-foreground">
                    Order {order.id} · {order.placedAt}
                  </p>
                </div>
                <Badge
                  className={cn(
                    order.status === "Delivered" ? "bg-muted text-muted-foreground" : "bg-accent-soft text-accent-dark",
                  )}
                >
                  {order.status}
                </Badge>
              </div>

              <ul className="mt-4 space-y-2.5">
                {order.items.map((item) => (
                  <li key={item.dishId} className="flex items-center gap-3">
                    <div className="relative size-11 shrink-0 overflow-hidden rounded-[14px] bg-muted">
                      <Image src={item.image} alt={item.name} fill sizes="44px" className="object-cover" />
                    </div>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-foreground">
                      {item.name}
                      <span className="text-muted-foreground"> × {item.quantity}</span>
                    </span>
                    <span className="text-[13.5px] font-medium text-foreground">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-[13px] text-muted-foreground">
                  Paid <span className="font-semibold text-foreground">{formatPrice(order.total)}</span>
                  <span className="block max-w-[340px] truncate text-[12px]">{order.address}</span>
                </p>
                <Button variant="soft" size="sm" className="rounded-full" onClick={() => onReorder(order)}>
                  <RotateCcw className="size-3.5" />
                  Reorder
                </Button>
              </div>
            </motion.article>
          ))
        )}
      </div>
    </div>
  );
}
