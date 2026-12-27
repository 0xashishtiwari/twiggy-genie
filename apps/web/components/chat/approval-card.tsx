"use client";

import { useState } from "react";
import {
  Bike,
  Check,
  Clock3,
  Loader2,
  MapPin,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { cleanChatText, formatExpiry } from "@/lib/chat-display";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AgentPreview } from "@/lib/api/types";

export interface ApprovalDecisionInput {
  approved: boolean;
  highValueConfirmed?: boolean;
  expectedTotal?: number;
}

interface ApprovalCardProps {
  preview: AgentPreview;
  state: "awaiting" | "placed" | "rejected" | "failed";
  isApproving?: boolean;
  errorMessage?: string;
  onApprove: (decision: ApprovalDecisionInput) => void;
}

/**
 * Checkout preview as a clean receipt card: itemized rows, a
 * hairline divider and a bold total. Placing an order requires
 * pressing Approve here (POST /api/agent/approve), never a chat
 * message. Expiry is shown relative ("Expires in 9 mins"), never
 * as a raw ISO timestamp.
 */
export function ApprovalCard({
  preview,
  state,
  isApproving = false,
  errorMessage,
  onApprove,
}: ApprovalCardProps) {
  const [highValueConfirmed, setHighValueConfirmed] = useState(false);
  const expiresAt = new Date(preview.expiresAt);
  const expired = Number.isNaN(expiresAt.getTime())
    ? false
    : expiresAt.getTime() <= Date.now();
  const needsHighValue = preview.requiresAdditionalConfirmation;
  const canApprove =
    !isApproving && !expired && (!needsHighValue || highValueConfirmed);

  return (
    <div className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-border bg-surface shadow-lift">
      <div
        className="h-1 bg-gradient-to-r from-primary-hover via-warning to-primary"
        aria-hidden
      />
      {/* Receipt header */}
      <div className="flex items-start gap-3.5 px-5 pt-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xs">
          <Store className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
            Order preview
          </p>
          <p className="truncate pt-0.5 font-serif text-[19px] font-semibold leading-tight text-foreground">
            {preview.restaurantName}
          </p>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-1 text-[12px] font-medium text-foreground-muted">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3.5 shrink-0 text-primary" aria-hidden />
              {expired
                ? "Expired. Ask Genie to preview again."
                : formatExpiry(preview.expiresAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Bike className="size-3.5 text-primary" aria-hidden />~
              {preview.estimatedDeliveryMinutes} min
            </span>
          </p>
        </div>
        {state === "placed" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-success ring-1 ring-success/30">
            <Check className="size-3" aria-hidden /> Placed
          </span>
        ) : state === "rejected" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-foreground-muted ring-1 ring-border">
            <X className="size-3" aria-hidden /> Not placed
          </span>
        ) : null}
      </div>

      <div className="px-5 py-4">
        {/* Items */}
        <ul className="space-y-2.5">
          {preview.items.map((item) => (
            <li
              key={item.dishId}
              className="flex items-baseline justify-between gap-3 text-[13.5px]"
            >
              <span className="min-w-0">
                <span className="font-medium text-foreground-secondary">
                  {item.dishName}
                </span>
                <span className="whitespace-nowrap text-foreground-muted">
                  {" "}
                  × {item.quantity} · {formatPrice(item.unitPrice)}
                </span>
                {item.priceChanged ? (
                  <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-primary ring-1 ring-border">
                    price updated
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-foreground">
                {formatPrice(item.itemTotal)}
              </span>
            </li>
          ))}
        </ul>

        {/* Totals */}
        <dl className="mt-4 space-y-1.5 border-t border-border pt-3.5 text-[13px]">
          <div className="flex justify-between text-foreground-muted">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatPrice(preview.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-foreground-muted">
            <dt>Delivery fee</dt>
            <dd className="tabular-nums">
              {preview.deliveryFee === 0
                ? "Free"
                : formatPrice(preview.deliveryFee)}
            </dd>
          </div>
        </dl>
        <div className="mt-3 flex items-baseline justify-between border-t border-border pt-3">
          <span className="text-[14px] font-extrabold text-foreground">Total</span>
          <span className="text-[20px] font-extrabold tracking-tight tabular-nums text-foreground">
            {formatPrice(preview.total)}
          </span>
        </div>

        <p className="flex items-start gap-1.5 pt-3 text-[12.5px] text-foreground-muted">
          <MapPin
            className="mt-0.5 size-3.5 shrink-0 text-primary"
            aria-hidden
          />
          <span className="line-clamp-2">{preview.deliveryAddress}</span>
        </p>

        {state === "failed" && errorMessage ? (
          <p className="mt-3.5 rounded-2xl border border-destructive/25 bg-destructive-soft px-4 py-3 text-[13px] leading-relaxed text-destructive">
            {cleanChatText(errorMessage)}
          </p>
        ) : null}

        {state === "awaiting" ? (
          <>
            {needsHighValue ? (
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-border bg-muted px-4 py-3 text-[13px] leading-relaxed text-foreground-secondary">
                <input
                  type="checkbox"
                  checked={highValueConfirmed}
                  onChange={(e) => setHighValueConfirmed(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  I explicitly confirm this order total of{" "}
                  <strong className="text-foreground">
                    {formatPrice(preview.total)}
                  </strong>{" "}
                  (above ₹2,000).
                </span>
              </label>
            ) : null}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-border bg-surface text-foreground-secondary shadow-xs hover:bg-subtle hover:text-foreground sm:w-32"
                disabled={isApproving}
                onClick={() => onApprove({ approved: false })}
              >
                <X className="size-4" aria-hidden /> Not now
              </Button>
              <Button
                type="button"
                className="flex-1 rounded-full bg-gradient-to-r from-primary to-primary-hover font-bold text-primary-foreground shadow-lift transition hover:from-primary-hover hover:to-primary"
                disabled={!canApprove}
                onClick={() =>
                  onApprove({
                    approved: true,
                    ...(needsHighValue ? { highValueConfirmed: true } : {}),
                    expectedTotal: preview.total,
                  })
                }
              >
                {isApproving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />{" "}
                    Placing…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="size-4" aria-hidden /> Approve &amp;
                    place order · {formatPrice(preview.total)}
                  </>
                )}
              </Button>
            </div>
            <p
              className={cn(
                "pt-2.5 text-center text-[11.5px] text-foreground-muted",
                expired && "font-semibold text-destructive",
              )}
            >
              {expired
                ? "This preview expired. Ask Genie to preview your order again."
                : "Nothing is placed until you approve here."}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
