"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./reveal";

const POINTS = [
  {
    title: "Built as a ticket",
    copy: "Items, quantities, fees and the total, set out in plain type. Nothing hides below the fold.",
  },
  {
    title: "Confirmation required",
    copy: "The preview creates a one-time confirmation ID bound to you and this cart. It expires, and ordering cannot happen without it.",
  },
  {
    title: "Yours to edit",
    copy: "Ask Genie to make it two or pick another dish. The ticket updates as you talk.",
  },
];

function TicketRow({
  label,
  value,
  strong = false,
  delay = 0,
}: {
  label: string;
  value: string;
  strong?: boolean;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className="flex items-baseline font-mono text-[13px] uppercase tracking-wide"
    >
      <span
        className={strong ? "font-bold text-foreground" : "text-foreground-secondary"}
      >
        {label}
      </span>
      <span
        aria-hidden
        className="mx-2.5 flex-1 -translate-y-0.5 border-b-2 border-dotted border-primary/30"
      />
      <span
        className={strong ? "font-bold text-foreground" : "text-foreground-secondary"}
      >
        {value}
      </span>
    </motion.div>
  );
}

export function ProductPreview() {
  return (
    <section
      id="discover"
      className="overflow-x-clip bg-primary py-24 text-primary-foreground sm:py-32"
    >
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          <h2 className="max-w-[480px] font-serif text-5xl italic leading-[1.05] tracking-[-0.01em] sm:text-6xl">
            Review it like a receipt.
          </h2>
          <p className="max-w-[460px] pt-5 text-[17px] leading-relaxed text-primary-foreground/65">
            Every order builds into a simple ticket before it goes anywhere.
            Prices and totals are calculated by the commerce backend, never
            guessed by the assistant. Read it, change it, or confirm it.
          </p>

          <div className="mt-10 border-t border-border/15">
            {POINTS.map((point) => (
              <div
                key={point.title}
                className="grid gap-1 border-b border-border/15 py-5 sm:grid-cols-[150px_1fr] sm:gap-6"
              >
                <h3 className="text-[15px] font-semibold text-primary-foreground">
                  {point.title}
                </h3>
                <p className="max-w-[420px] text-[14.5px] leading-relaxed text-primary-foreground/60">
                  {point.copy}
                </p>
              </div>
            ))}
          </div>

          <Link
            href="/chat"
            className="group mt-9 inline-flex h-12 items-center gap-2 rounded-full bg-surface px-6 text-[15px] font-medium text-foreground transition hover:bg-border active:scale-[0.98]"
          >
            Try the live preview
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        <Reveal delay={0.1}>
          <motion.div
            initial={{ opacity: 0, y: 32, rotate: 1.5 }}
            whileInView={{ opacity: 1, y: 0, rotate: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            whileHover={{ rotate: -1.2, y: -6 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto w-full max-w-[440px]"
          >
            <div className="rounded-t-[8px] bg-surface px-7 pb-2 pt-7 text-foreground">
              <p className="text-center font-mono text-[15px] font-bold uppercase tracking-[0.18em]">
                Twiggy Genie
              </p>
              <p className="pt-1.5 text-center font-mono text-[11px] uppercase tracking-widest text-foreground-muted">
                Order ticket · Preview
              </p>

              <div className="mt-6 space-y-2.5 border-t-2 border-dashed border-primary/20 pt-5">
                <TicketRow
                  label="Paneer Butter Masala × 1"
                  value="₹279"
                  delay={0.05}
                />
                <TicketRow label="Garlic Naan × 2" value="₹158" delay={0.12} />
                <TicketRow label="Gulab Jamun × 1" value="₹129" delay={0.19} />
              </div>

              <div className="mt-5 space-y-2.5 border-t-2 border-dashed border-primary/20 pt-5">
                <TicketRow label="Subtotal" value="₹566" delay={0.3} />
                <TicketRow label="Delivery" value="Free" delay={0.36} />
                <div className="pt-1">
                  <TicketRow label="Total" value="₹566" strong delay={0.42} />
                </div>
              </div>

              <div className="relative mt-6 border-t-2 border-dashed border-primary/25 pt-6">
                <span
                  aria-hidden
                  className="absolute -left-10 top-0 size-6 -translate-y-1/2 rounded-full bg-primary"
                />
                <span
                  aria-hidden
                  className="absolute -right-10 top-0 size-6 -translate-y-1/2 rounded-full bg-primary"
                />
                <p className="text-center font-mono text-[12px] uppercase tracking-widest text-foreground-muted">
                  Nothing placed yet
                </p>
                <p className="pt-2 text-center text-[13px] leading-relaxed text-muted-foreground">
                  Confirm in the app when the ticket reads right.
                </p>
                <div className="flex justify-center pb-5 pt-4">
                  <span className="inline-flex h-10 items-center rounded-full bg-primary px-5 font-mono text-[12px] font-bold uppercase tracking-widest text-primary-foreground">
                    Confirm order
                  </span>
                </div>
              </div>
            </div>
            <div
              aria-hidden
              className="h-3 rounded-b-[8px] bg-surface [clip-path:polygon(0_0,100%_0,98%_100%,94%_30%,90%_100%,86%_30%,82%_100%,78%_30%,74%_100%,70%_30%,66%_100%,62%_30%,58%_100%,54%_30%,50%_100%,46%_30%,42%_100%,38%_30%,34%_100%,30%_30%,26%_100%,22%_30%,18%_100%,14%_30%,10%_100%,6%_30%,2%_100%,0_30%)]"
            />
          </motion.div>
        </Reveal>
      </div>
    </section>
  );
}
