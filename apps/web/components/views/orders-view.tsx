"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  Loader2,
  MapPin,
  RotateCcw,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { Order } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  cancelOrder as cancelOrderRequest,
  fetchOrderTracking,
  isOrderActive,
} from "@/lib/api/orders";
import { cn } from "@/lib/utils";

interface OrdersViewProps {
  orders: Order[];
  ordersLoading?: boolean;
  ordersError?: string | null;
  onRetryOrders?: () => void;
  onReorder: (order: Order) => void;
  onNewChat: () => void;
}

const STATUS_STYLES: Record<string, string> = {
  PLACED: "bg-accent-soft text-accent-dark",
  ACCEPTED: "bg-accent-soft text-accent-dark",
  PREPARING: "bg-accent-soft text-accent-dark",
  OUT_FOR_DELIVERY: "bg-accent-soft text-accent-dark",
  DELIVERED: "bg-muted text-muted-foreground",
  CANCELLED: "bg-[#fdf0ef] text-[#b3261e]",
};

const STATUS_LABELS: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function OrdersView({
  orders,
  ordersLoading = false,
  ordersError,
  onRetryOrders,
  onReorder,
  onNewChat,
}: OrdersViewProps) {
  const queryClient = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const trackingQuery = useQuery({
    queryKey: ["order-tracking", expandedId],
    queryFn: () => fetchOrderTracking(expandedId!),
    enabled: expandedId !== null,
    refetchInterval: (query) => {
      const status = query.state.data?.status ?? "";
      return isOrderActive(status) ? 15_000 : false;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (input: { orderId: string; reason?: string }) =>
      cancelOrderRequest(input.orderId, input.reason),
    onSuccess: async () => {
      setCancellingId(null);
      setCancelReason("");
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      await queryClient.invalidateQueries({
        queryKey: ["order-tracking"],
      });
    },
    onError: (err) => {
      setActionError(getApiErrorMessage(err));
    },
  });

  const cancellable = (order: Order) =>
    order.status === "PLACED" || order.status === "ACCEPTED";

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className="font-serif text-[28px] font-semibold italic tracking-tight text-foreground">
          My Orders
        </h1>
        <p className="pt-1 text-[14px] text-muted-foreground">
          Your recent meals, with live status from the backend.
        </p>
      </motion.div>

      {actionError ? (
        <p className="mt-4 rounded-2xl bg-[#fdf0ef] px-4 py-3 text-[13px] text-[#b3261e]">
          {actionError}
        </p>
      ) : null}

      <div className="mt-7 space-y-4">
        {ordersLoading ? (
          <p className="flex items-center gap-2 text-[14px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading your orders…
          </p>
        ) : ordersError ? (
          <div className="rounded-panel border border-border bg-surface p-10 text-center shadow-soft">
            <p className="text-[15px] font-medium text-foreground">
              We couldn&apos;t load your orders
            </p>
            <p className="pt-1 text-[13px] text-muted-foreground">
              {ordersError}
            </p>
            {onRetryOrders ? (
              <Button
                variant="soft"
                className="mt-4 rounded-full"
                onClick={onRetryOrders}
              >
                Retry
              </Button>
            ) : null}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-panel border border-border bg-surface p-10 text-center shadow-soft">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShoppingBag className="size-6" />
            </span>
            <p className="pt-4 text-[15px] font-medium text-foreground">
              No orders yet
            </p>
            <p className="pt-1 text-[13px] text-muted-foreground">
              When you place an order, it will show up here.
            </p>
            <Button
              variant="soft"
              className="mt-4 rounded-full"
              onClick={onNewChat}
            >
              Start a new chat
            </Button>
          </div>
        ) : (
          orders.map((order, index) => {
            const expanded = expandedId === order.id;
            const tracking =
              expanded && trackingQuery.data?.orderId === order.id
                ? trackingQuery.data
                : null;
            return (
              <motion.article
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: index * 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="rounded-panel border border-border bg-surface p-5 shadow-soft"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <p className="text-[15px] font-semibold text-foreground">
                      {order.restaurantName}
                    </p>
                    <p className="text-[12px] text-muted-foreground">
                      Order {order.id} · {order.placedAt}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      STATUS_STYLES[order.status] ??
                        "bg-muted text-muted-foreground",
                    )}
                  >
                    {STATUS_LABELS[order.status] ?? order.status}
                  </Badge>
                </div>

                <ul className="mt-4 space-y-2.5">
                  {order.items.map((item) => (
                    <li key={item.dishId} className="flex items-center gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-muted text-muted-foreground/60">
                        <UtensilsCrossed className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13.5px] text-foreground">
                        {item.name}
                        <span className="text-muted-foreground">
                          {" "}
                          × {item.quantity}
                        </span>
                      </span>
                      <span className="text-[13.5px] font-medium text-foreground">
                        {formatPrice(item.itemTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <p className="text-[13px] text-muted-foreground">
                    Paid{" "}
                    <span className="font-semibold text-foreground">
                      {formatPrice(order.total)}
                    </span>
                    <span className="block max-w-[340px] truncate text-[12px]">
                      {order.address}
                    </span>
                    {order.cancellationReason ? (
                      <span className="block max-w-[340px] truncate text-[12px]">
                        Reason: {order.cancellationReason}
                      </span>
                    ) : null}
                  </p>
                  <span className="flex flex-wrap items-center gap-2">
                    {cancellable(order) ? (
                      <Button
                        variant="soft"
                        size="sm"
                        className="rounded-full"
                        onClick={() => {
                          setActionError(null);
                          setCancellingId(
                            cancellingId === order.id ? null : order.id,
                          );
                        }}
                      >
                        <X className="size-3.5" /> Cancel
                      </Button>
                    ) : null}
                    <Button
                      variant="soft"
                      size="sm"
                      className="rounded-full"
                      onClick={() => onReorder(order)}
                    >
                      <RotateCcw className="size-3.5" />
                      Reorder
                    </Button>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : order.id)}
                      aria-expanded={expanded}
                      className="inline-flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground transition hover:bg-muted-dark/70 cursor-pointer"
                      aria-label="Toggle order status timeline"
                    >
                      <ChevronDown
                        className={cn(
                          "size-4 transition-transform",
                          expanded && "rotate-180",
                        )}
                      />
                    </button>
                  </span>
                </div>

                {cancellingId === order.id ? (
                  <div className="mt-4 rounded-2xl bg-muted/60 p-4">
                    <p className="text-[13.5px] font-medium text-foreground">
                      Cancel this order?
                    </p>
                    <input
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Reason (optional)"
                      maxLength={500}
                      className="mt-2.5 w-full rounded-[14px] border border-border bg-surface px-3.5 py-2.5 text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-accent/40"
                    />
                    <div className="flex gap-2 pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        disabled={cancelMutation.isPending}
                        onClick={() => setCancellingId(null)}
                      >
                        Keep order
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-full bg-[#b3261e] hover:bg-[#9a2019]"
                        disabled={cancelMutation.isPending}
                        onClick={() =>
                          cancelMutation.mutate({
                            orderId: order.id,
                            ...(cancelReason.trim()
                              ? { reason: cancelReason.trim() }
                              : {}),
                          })
                        }
                      >
                        {cancelMutation.isPending ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <X className="size-3.5" />
                        )}
                        Confirm cancellation
                      </Button>
                    </div>
                  </div>
                ) : null}

                {expanded ? (
                  <div className="mt-4 border-t border-border pt-4">
                    {trackingQuery.isPending ? (
                      <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" /> Loading
                        status…
                      </p>
                    ) : trackingQuery.isError ? (
                      <p className="text-[13px] text-[#b3261e]">
                        {getApiErrorMessage(trackingQuery.error)}
                      </p>
                    ) : tracking ? (
                      <div>
                        <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                          <MapPin className="size-3.5 shrink-0" />
                          {tracking.estimatedDeliveryAt
                            ? `Estimated delivery ${formatTime(tracking.estimatedDeliveryAt)}`
                            : "Estimated delivery to be confirmed"}
                          {isOrderActive(tracking.status)
                            ? " · updates automatically"
                            : ""}
                        </p>
                        <ol className="mt-3 space-y-2.5">
                          {tracking.history.map((entry, i) => (
                            <li
                              key={`${entry.newStatus}-${entry.createdAt}-${i}`}
                              className="flex items-start gap-2.5 text-[13px]"
                            >
                              <span
                                className={cn(
                                  "mt-1.5 size-2 shrink-0 rounded-full",
                                  i === tracking.history.length - 1
                                    ? "bg-accent"
                                    : "bg-muted-dark/60",
                                )}
                              />
                              <span className="text-foreground">
                                {STATUS_LABELS[entry.newStatus] ??
                                  entry.newStatus}
                                <span className="text-muted-foreground">
                                  {" "}
                                  · {formatTime(entry.createdAt)}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </motion.article>
            );
          })
        )}
      </div>
    </div>
  );
}
