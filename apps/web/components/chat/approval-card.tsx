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
 * Checkout preview with explicit approval. Shown only from backend
 * preview facts; placing an order requires pressing Approve here
 * (POST /api/agent/approve) — never a chat message.
 * Rendered as a receipt: dashed rules, item rows and a total block.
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
    <div className="w-full max-w-[560px] overflow-hidden rounded-[24px] border border-border bg-cream shadow-lift">
      {/* Receipt header */}
      <div className="flex items-start gap-3.5 bg-forest px-5 py-4 text-white">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
          <Store className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/60">
            Order preview
          </p>
          <p className="truncate pt-0.5 text-[16px] font-semibold tracking-tight">
            {preview.restaurantName}
          </p>
          <p className="flex items-center gap-1.5 pt-0.5 text-[12px] text-white/70">
            <Clock3 className="size-3.5 shrink-0" aria-hidden />
            {expired
              ? "This preview has expired — ask Genie to preview again."
              : `Expires ${expiresAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`}
            <span className="inline-flex items-center gap-1">
              <Bike className="size-3.5" aria-hidden />
              ~{preview.estimatedDeliveryMinutes} min
            </span>
          </p>
        </div>
        {state === "placed" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-accent-dark">
            <Check className="size-3" aria-hidden /> Placed
          </span>
        ) : state === "rejected" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/85">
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
                <span className="font-medium text-foreground">{item.dishName}</span>
                <span className="whitespace-nowrap text-muted-foreground">
                  {" "}
                  × {item.quantity} · {formatPrice(item.unitPrice)}
                </span>
                {item.priceChanged ? (
                  <span className="ml-1.5 rounded-full bg-spice-soft px-1.5 py-0.5 text-[10px] font-semibold text-spice">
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
        <dl className="mt-4 space-y-1.5 border-t border-dashed border-border pt-3.5 text-[13px]">
          <div className="flex justify-between text-muted-foreground">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatPrice(preview.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <dt>Delivery fee</dt>
            <dd className="tabular-nums">
              {preview.deliveryFee === 0
                ? "Free"
                : formatPrice(preview.deliveryFee)}
            </dd>
          </div>
        </dl>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-accent-soft px-4 py-3">
          <span className="text-[13px] font-semibold text-accent-dark">Total</span>
          <span className="text-[18px] font-bold tracking-tight tabular-nums text-accent-dark">
            {formatPrice(preview.total)}
          </span>
        </div>

        <p className="flex items-start gap-1.5 pt-3.5 text-[12.5px] text-muted-foreground">
          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="line-clamp-2">{preview.deliveryAddress}</span>
        </p>

        {state === "failed" && errorMessage ? (
          <p className="mt-3.5 rounded-2xl bg-[#fdf0ef] px-4 py-3 text-[13px] leading-relaxed text-[#b3261e]">
            {errorMessage}
          </p>
        ) : null}

        {state === "awaiting" ? (
          <>
            {needsHighValue ? (
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-spice/30 bg-spice-soft px-4 py-3 text-[13px] leading-relaxed text-foreground">
                <input
                  type="checkbox"
                  checked={highValueConfirmed}
                  onChange={(e) => setHighValueConfirmed(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-spice"
                />
                <span>
                  I explicitly confirm this order total of{" "}
                  <strong>{formatPrice(preview.total)}</strong> (above ₹2,000).
                </span>
              </label>
            ) : null}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="rounded-full sm:w-32"
                disabled={isApproving}
                onClick={() => onApprove({ approved: false })}
              >
                <X className="size-4" aria-hidden /> Not now
              </Button>
              <Button
                type="button"
                className="flex-1 rounded-full bg-forest shadow-[0_6px_18px_rgba(38,53,43,0.3)] hover:bg-accent-dark"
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
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Placing…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="size-4" aria-hidden /> Approve &amp; place
                    order · {formatPrice(preview.total)}
                  </>
                )}
              </Button>
            </div>
            <p
              className={cn(
                "pt-2.5 text-center text-[11.5px] text-muted-foreground",
                expired && "font-semibold text-[#b3261e]",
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
