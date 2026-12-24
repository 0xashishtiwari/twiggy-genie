"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import type { ToolStep } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ToolActivity({ steps }: { steps: ToolStep[] }) {
  const [open, setOpen] = useState(false);
  if (steps.length === 0) return null;

  const allDone = steps.every((s) => s.status === "done");
  const activeStep = [...steps].reverse().find((s) => s.status === "active") ?? steps[steps.length - 1];
  const summary = allDone
    ? steps.map((s) => s.label.replace(/\.\.\.$/, "")).join(" · ")
    : (activeStep?.label ?? "Working");

  return (
    <div className="w-fit max-w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/70 py-1.5 pl-2.5 pr-2 text-[12px] text-muted-foreground transition hover:text-foreground cursor-pointer"
      >
        {allDone ? (
          <span className="flex size-4 items-center justify-center rounded-full bg-accent text-white">
            <Check className="size-2.5" />
          </span>
        ) : (
          <Loader2 className="size-3.5 animate-spin text-accent" />
        )}
        <span className="max-w-[260px] truncate sm:max-w-none">{summary}</span>
        <ChevronDown
          className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-1.5 rounded-2xl border border-border bg-surface p-3 shadow-soft">
              {steps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-center gap-2.5 text-[13px] text-muted-foreground"
                >
                  {step.status === "done" ? (
                    <span className="flex size-5 items-center justify-center rounded-full bg-accent-soft text-accent-dark">
                      <Check className="size-3" />
                    </span>
                  ) : step.status === "active" ? (
                    <Loader2 className="size-4 animate-spin text-accent" />
                  ) : (
                    <Sparkles className="size-4 text-muted-foreground/50" />
                  )}
                  <span className={cn(step.status === "done" && "text-foreground")}>
                    {step.label}
                  </span>
                </li>
              ))}
            </div>
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
