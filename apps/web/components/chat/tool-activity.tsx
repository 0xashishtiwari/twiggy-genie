"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { useState } from "react";
import type { ToolStep } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ToolActivity({ steps }: { steps: ToolStep[] }) {
  const [open, setOpen] = useState(false);
  if (steps.length === 0) return null;

  const doneCount = steps.filter(
    (s) => s.status === "done" || s.status === "error",
  ).length;
  const allDone = doneCount === steps.length;
  const hasError = steps.some((s) => s.status === "error");
  const activeStep =
    [...steps].reverse().find((s) => s.status === "active") ??
    steps[steps.length - 1];
  const summary = allDone
    ? steps.map((s) => s.label.replace(/\.\.\.$/, "")).join(" · ")
    : (activeStep?.label ?? "Working");
  const progress = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="w-full max-w-[560px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border bg-white/[0.05] py-2.5 pl-3 pr-2.5 text-left backdrop-blur-sm transition-colors duration-200 hover:bg-white/[0.08]",
          hasError && !allDone ? "border-red-400/30" : "border-white/10",
        )}
      >
        {allDone ? (
          <span
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full",
              hasError ? "bg-red-500 text-white" : "bg-pop text-pop-ink",
            )}
          >
            {hasError ? <X className="size-3" /> : <Check className="size-3" />}
          </span>
        ) : (
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-pop/15">
            <Loader2 className="size-3 animate-spin text-pop" />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-white/75">
          {summary}
        </span>
        {!allDone ? (
          <span className="shrink-0 text-[11px] font-medium tabular-nums text-white/40">
            {doneCount}/{steps.length}
          </span>
        ) : null}
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-white/40 transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {!allDone ? (
        <div
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progress"
        >
          <motion.div
            className="h-full rounded-full bg-pop"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      ) : null}

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <ul className="relative mt-3 space-y-2.5 pb-1 pl-1">
              <span
                className="absolute bottom-2 left-[13px] top-2 w-px bg-white/10"
                aria-hidden
              />
              {steps.map((step) => (
                <li
                  key={step.id}
                  className="relative flex items-center gap-3 text-[13px]"
                >
                  {step.status === "done" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-pop text-pop-ink shadow-[0_2px_10px_rgba(183,240,74,0.3)]">
                      <Check className="size-3" />
                    </span>
                  ) : step.status === "error" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-white shadow-[0_2px_10px_rgba(239,68,68,0.35)]">
                      <X className="size-3" />
                    </span>
                  ) : step.status === "active" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-pop/40 bg-[#171e18] shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
                      <Loader2 className="size-3 animate-spin text-pop" />
                    </span>
                  ) : (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-white/35">
                      <span className="size-1.5 rounded-full bg-current" />
                    </span>
                  )}
                  <span
                    className={cn(
                      step.status === "done" && "text-white/85",
                      step.status === "active" && "font-semibold text-white",
                      step.status === "pending" && "text-white/40",
                      step.status === "error" && "text-red-300",
                    )}
                  >
                    {step.label}
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
