"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  Loader2,
  MapPin,
  RotateCcw,
  ShoppingBag,
  X,
} from "lucide-react";
import type { Order } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { shortOrderId } from "@/lib/chat-display";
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
  PLACED: "bg-success-soft font-bold text-success ring-1 ring-success/30",
  ACCEPTED: "bg-success-soft font-bold text-success ring-1 ring-success/30",
  PREPARING: "bg-warning/15 font-bold text-warning",
  OUT_FOR_DELIVERY: "bg-accent/15 font-bold text-accent-dark",
  DELIVERED: "bg-muted font-bold text-foreground-muted",
  CANCELLED: "bg-destructive/15 font-bold text-destructive",
};

const STATUS_LABELS: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/** Deterministic artwork gradients (dishes carry no photos). */
const ART_GRADIENTS: Array<[string, string]> = [
  ["var(--color-dish-1a)", "var(--color-dish-1b)"],
  ["var(--color-dish-2a)", "var(--color-dish-2b)"],
  ["var(--color-dish-3a)", "var(--color-dish-3b)"],
  ["var(--color-dish-4a)", "var(--color-dish-4b)"],
  ["var(--color-dish-5a)", "var(--color-dish-5b)"],
  ["var(--color-dish-6a)", "var(--color-dish-6b)"],
];

function gradientFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const [from, to] = ART_GRADIENTS[hash % ART_GRADIENTS.length]!;
  return `linear-gradient(135deg, ${from} 0%, ${to} 115%)`;
}

const STATUS_FLOW = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

const STEP_LABELS: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "On its way",
  DELIVERED: "Delivered",
};

/** Live order-progress stepper (Placed → Delivered), Mobbin-style. */
function StatusStepper({ status }: { status: string }) {
  const current = STATUS_FLOW.indexOf(status as (typeof STATUS_FLOW)[number]);
  if (current < 0) return null;
  const progress = (current / (STATUS_FLOW.length - 1)) * 100;
  return (
    <div
      className="mt-5"
      aria-label={`Order status: ${STATUS_LABELS[status] ?? status}`}
    >
      <div className="relative flex justify-between">
        <span
          className="absolute left-3 right-3 top-3 h-0.5 bg-border"
          aria-hidden
        />
        <span
          className="absolute left-3 top-3 h-0.5 bg-primary shadow-lift transition-all duration-500"
          style={{ width: `calc(${progress}% - ${progress * 0.06}px)` }}
          aria-hidden
        />
        {STATUS_FLOW.map((step, i) => {
          const done = i < current;
          const isCurrent = i === current;
          return (
            <span
              key={step}
              className="relative z-10 flex w-14 flex-col items-center gap-1.5"
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border",
                  done && "border-primary bg-primary text-primary-foreground",
                  isCurrent &&
                    "border-primary bg-primary/20 text-primary shadow-lift",
                  !done &&
                    !isCurrent &&
                    "border-border bg-muted text-foreground-muted/70",
                )}
                aria-hidden
              >
                {done ? (
                  <Check className="size-3.5" />
                ) : (
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      isCurrent ? "bg-primary" : "bg-current",
                    )}
                  />
                )}
              </span>
              <span
                className={cn(
                  "text-center text-[10px] font-semibold leading-tight",
                  isCurrent
                    ? "text-primary"
                    : done
                      ? "text-foreground/70"
                      : "text-foreground-muted/80",
                )}
              >
                {STEP_LABELS[step]}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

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
    <div className="min-h-full bg-surface">
      <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="font-serif text-[32px] font-semibold tracking-tight text-foreground">
            My Orders
          </h1>
          <p className="pt-1 text-[14px] text-foreground-muted">
            Your recent meals and their current status.
          </p>
          {orders.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-3.5">
              <span className="rounded-full bg-muted px-3 py-1 text-[12px] font-semibold text-foreground/70 ring-1 ring-border">
                {orders.length} order{orders.length === 1 ? "" : "s"}
              </span>
              {orders.filter((o) => isOrderActive(o.status)).length > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-[12px] font-bold text-primary">
                  <span
                    className="size-1.5 animate-pulse rounded-full bg-primary"
                    aria-hidden
                  />
                  {orders.filter((o) => isOrderActive(o.status)).length} in
                  progress
                </span>
              ) : null}
            </div>
          ) : null}
        </motion.div>

        {actionError ? (
          <p className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
            {actionError}
          </p>
        ) : null}

        <div className="mt-7 space-y-4">
          {ordersLoading ? (
            <p className="flex items-center gap-2 text-[14px] text-foreground-muted">
              <Loader2
                className="size-4 animate-spin text-primary"
                aria-hidden
              />{" "}
              Loading your orders…
            </p>
          ) : ordersError ? (
            <div className="rounded-[24px] border border-border bg-surface p-10 text-center shadow-xs">
              <p className="text-[15px] font-bold text-foreground">
                We couldn&apos;t load your orders
              </p>
              <p className="pt-1 text-[13px] text-foreground-muted">
                {ordersError}
              </p>
              {onRetryOrders ? (
                <Button
                  className="mt-4 rounded-full bg-gradient-to-r from-primary to-primary-hover font-bold text-primary-foreground shadow-lift hover:from-primary-hover hover:to-primary"
                  onClick={onRetryOrders}
                >
                  Retry
                </Button>
              ) : null}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-[24px] border border-border bg-surface p-10 text-center shadow-xs">
              <span className="mx-auto flex size-16 items-center justify-center rounded-full border border-dashed border-primary/40 bg-muted/50 text-primary">
                <ShoppingBag className="size-6" aria-hidden />
              </span>
              <p className="pt-4 text-[16px] font-bold tracking-tight text-foreground">
                No orders yet
              </p>
              <p className="pt-1 text-[13px] text-foreground-muted">
                When you place an order, it will show up here.
              </p>
              <Button
                className="mt-5 rounded-full bg-gradient-to-r from-primary to-primary-hover font-bold text-primary-foreground shadow-lift hover:from-primary-hover hover:to-primary"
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
                  className="rounded-2xl border border-border bg-surface p-5 shadow-lift"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-2xl font-serif text-[18px] font-semibold italic text-primary-foreground shadow-lift"
                        style={{
                          background: gradientFor(order.restaurantName),
                        }}
                        aria-hidden
                      >
                        {order.restaurantName.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15.5px] font-bold tracking-tight text-foreground">
                          {order.restaurantName}
                        </p>
                        <p
                          className="truncate text-[12px] text-foreground-muted"
                          title={`Order ${order.id} · ${order.placedAt}`}
                        >
                          Order {shortOrderId(order.id)} · {order.placedAt}
                        </p>
                      </div>
                    </div>
                    <Badge
                      className={cn(
                        "gap-1.5",
                        STATUS_STYLES[order.status] ??
                          "bg-muted font-bold text-foreground-muted",
                      )}
                    >
                      <span
                        className="size-1.5 rounded-full bg-current"
                        aria-hidden
                      />
                      {STATUS_LABELS[order.status] ?? order.status}
                    </Badge>
                  </div>

                  {order.status !== "CANCELLED" ? (
                    <StatusStepper status={order.status} />
                  ) : (
                    <p className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 text-[12.5px] font-semibold text-destructive">
                      This order was cancelled
                      {order.cancellationReason
                        ? `: ${order.cancellationReason}`
                        : ""}
                      .
                    </p>
                  )}

                  <ul className="mt-4 space-y-2.5">
                    {order.items.map((item) => (
                      <li key={item.dishId} className="flex items-center gap-3">
                        <span
                          className="card-texture relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl"
                          style={
                            item.image
                              ? undefined
                              : { background: gradientFor(item.dishId) }
                          }
                        >
                          {item.image ? (
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          ) : (
                            <span
                              className="font-serif text-[18px] font-semibold italic text-primary-foreground"
                              aria-hidden
                            >
                              {item.name.charAt(0)}
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-foreground">
                          {item.name}
                          <span className="text-foreground-muted">
                            {" "}
                            × {item.quantity}
                          </span>
                        </span>
                        <span className="text-[13.5px] font-semibold tabular-nums text-foreground">
                          {formatPrice(item.itemTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <p className="text-[13px] text-foreground-muted">
                      Paid{" "}
                      <span className="font-extrabold tabular-nums text-foreground">
                        {formatPrice(order.total)}
                      </span>
                      <span className="text-foreground-muted/80">
                        {" "}
                        · {order.items.reduce((n, i) => n + i.quantity, 0)} item
                        {order.items.reduce((n, i) => n + i.quantity, 0) === 1
                          ? ""
                          : "s"}
                      </span>
                      <span
                        className="block max-w-[340px] truncate text-[12px]"
                        title={order.address}
                      >
                        {order.address}
                      </span>
                      {order.cancellationReason ? (
                        <span
                          className="block max-w-[340px] truncate text-[12px]"
                          title={`Reason: ${order.cancellationReason}`}
                        >
                          Reason: {order.cancellationReason}
                        </span>
                      ) : null}
                    </p>
                    <span className="flex flex-wrap items-center gap-2">
                      {cancellable(order) ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full border-destructive/30 bg-destructive/10 font-semibold text-destructive hover:bg-destructive/20 hover:text-destructive"
                          onClick={() => {
                            setActionError(null);
                            setCancellingId(
                              cancellingId === order.id ? null : order.id,
                            );
                          }}
                        >
                          <X className="size-3.5" aria-hidden /> Cancel
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        className="rounded-full bg-gradient-to-r from-primary to-primary-hover font-bold text-primary-foreground shadow-lift hover:from-primary-hover hover:to-primary"
                        onClick={() => onReorder(order)}
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                        Reorder
                      </Button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expanded ? null : order.id)
                        }
                        aria-expanded={expanded}
                        className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-muted px-3.5 text-[12.5px] font-semibold text-foreground/70 ring-1 ring-border transition hover:bg-muted hover:text-primary"
                        aria-label="Toggle order status timeline"
                      >
                        {expanded ? "Hide" : "Track"}
                        <ChevronDown
                          className={cn(
                            "size-4 transition-transform",
                            expanded && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </button>
                    </span>
                  </div>

                  {cancellingId === order.id ? (
                    <div className="mt-4 rounded-2xl border border-destructive/20 bg-destructive/[0.07] p-4">
                      <p className="text-[13.5px] font-semibold text-foreground">
                        Cancel this order?
                      </p>
                      <input
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Reason (optional)"
                        maxLength={500}
                        className="mt-2.5 w-full rounded-[14px] border border-border bg-surface px-3.5 py-2.5 text-[13.5px] text-foreground outline-none placeholder:text-foreground-muted/70 focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
                      />
                      <div className="flex flex-wrap gap-2 pt-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-full border-border bg-transparent font-semibold text-foreground hover:bg-muted hover:text-foreground"
                          disabled={cancelMutation.isPending}
                          onClick={() => setCancellingId(null)}
                        >
                          Keep order
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="rounded-full bg-destructive font-bold text-primary-foreground hover:bg-destructive"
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
                            <X className="size-3.5" aria-hidden />
                          )}
                          Confirm cancellation
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {expanded ? (
                    <div className="mt-4 border-t border-border pt-4">
                      {trackingQuery.isPending ? (
                        <p className="flex items-center gap-2 text-[13px] text-foreground-muted">
                          <Loader2
                            className="size-4 animate-spin text-primary"
                            aria-hidden
                          />{" "}
                          Loading status…
                        </p>
                      ) : trackingQuery.isError ? (
                        <p className="text-[13px] text-destructive">
                          {getApiErrorMessage(trackingQuery.error)}
                        </p>
                      ) : tracking ? (
                        <div>
                          <p className="flex items-center gap-1.5 text-[13px] text-foreground-muted">
                            <MapPin
                              className="size-3.5 shrink-0 text-primary"
                              aria-hidden
                            />
                            {tracking.estimatedDeliveryAt
                              ? `Estimated delivery ${formatTime(tracking.estimatedDeliveryAt)}`
                              : "Estimated delivery to be confirmed"}
                            {isOrderActive(tracking.status)
                              ? " · updates automatically"
                              : ""}
                          </p>
                          <ol className="relative mt-3.5 space-y-2.5">
                            <span
                              className="absolute bottom-1.5 left-[3px] top-1.5 w-px bg-border"
                              aria-hidden
                            />
                            {tracking.history.map((entry, i) => (
                              <li
                                key={`${entry.newStatus}-${entry.createdAt}-${i}`}
                                className="relative flex items-start gap-2.5 text-[13px]"
                              >
                                <span
                                  className={cn(
                                    "relative z-10 mt-1.5 size-2 shrink-0 rounded-full",
                                    i === tracking.history.length - 1
                                      ? "bg-primary shadow-lift"
                                      : "bg-border",
                                  )}
                                  aria-hidden
                                />
                                <span className="text-foreground/90">
                                  {STATUS_LABELS[entry.newStatus] ??
                                    entry.newStatus}
                                  <span className="text-foreground-muted">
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
    </div>
  );
}
