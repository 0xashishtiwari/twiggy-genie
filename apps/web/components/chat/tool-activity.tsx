"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ToolStep } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  return `${seconds >= 10 ? Math.round(seconds) : seconds.toFixed(1)}s`;
}

/**
 * Readable tool-call trace. While a turn is streaming it stays open
 * and updates live (step, outcome detail, per-step duration, overall
 * progress); when the turn finishes it collapses to a one-line
 * summary that can be reopened. Completed traces restored from
 * storage start collapsed.
 */
export function ToolActivity({ steps }: { steps: ToolStep[] }) {
  const doneCount = steps.filter(
    (s) => s.status === "done" || s.status === "error",
  ).length;
  const allDone = steps.length > 0 && doneCount === steps.length;
  const hasActive = steps.some((s) => s.status === "active");
  const [open, setOpen] = useState<boolean>(() =>
    steps.some((s) => s.status === "active" || s.status === "pending"),
  );

  // Collapse once the turn completes; manual reopening afterwards is
  // respected because this only fires on the transition to allDone.
  useEffect(() => {
    if (allDone) setOpen(false);
  }, [allDone]);

  if (steps.length === 0) return null;

  const hasError = steps.some((s) => s.status === "error");
  const activeStep =
    [...steps].reverse().find((s) => s.status === "active") ??
    steps[steps.length - 1];
  const totalDurationMs = steps.reduce(
    (sum, s) => sum + (s.durationMs ?? 0),
    0,
  );
  const summary = allDone
    ? [
        `${steps.length} step${steps.length === 1 ? "" : "s"}`,
        ...(hasError ? ["with errors"] : []),
        ...(totalDurationMs > 0 ? [formatDuration(totalDurationMs)] : []),
      ].join(" · ")
    : (activeStep?.label ?? "Working");
  const progress = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="w-full max-w-[560px]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border bg-muted py-2.5 pl-3 pr-2.5 text-left backdrop-blur-sm transition-colors duration-200 hover:bg-muted",
          hasError && !allDone ? "border-red-400/30" : "border-border",
        )}
      >
        {allDone ? (
          <span
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full",
              hasError ? "bg-red-500 text-white" : "bg-forest text-white",
            )}
          >
            {hasError ? <X className="size-3" /> : <Check className="size-3" />}
          </span>
        ) : (
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-soft">
            <Loader2 className="size-3 animate-spin text-accent" />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground/80">
          {allDone ? (
            <>
              <span className="font-semibold text-foreground/90">
                Completed
              </span>
              {" — "}
              {summary}
            </>
          ) : (
            summary
          )}
        </span>
        {!allDone ? (
          <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
            {doneCount}/{steps.length}
          </span>
        ) : null}
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {!allDone ? (
        <div
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted-dark"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progress"
        >
          <motion.div
            className="h-full rounded-full bg-forest"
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
                className="absolute bottom-2 left-[13px] top-2 w-px bg-muted-dark"
                aria-hidden
              />
              {steps.map((step) => (
                <li
                  key={step.id}
                  className="relative flex items-center gap-3 text-[13px]"
                >
                  {step.status === "done" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-forest text-white shadow-[0_2px_10px_rgba(47,74,58,0.3)]">
                      <Check className="size-3" />
                    </span>
                  ) : step.status === "error" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-white shadow-[0_2px_10px_rgba(239,68,68,0.35)]">
                      <X className="size-3" />
                    </span>
                  ) : step.status === "active" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-muted shadow-[0_2px_10px_rgba(38,53,43,0.4)]">
                      <Loader2 className="size-3 animate-spin text-accent" />
                    </span>
                  ) : (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground/80">
                      <span className="size-1.5 rounded-full bg-current" />
                    </span>
                  )}
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate",
                      step.status === "done" && "text-foreground/90",
                      step.status === "active" &&
                        "font-semibold text-foreground",
                      step.status === "pending" && "text-muted-foreground",
                      step.status === "error" && "text-[#b3261e]",
                    )}
                  >
                    {step.label}
                  </span>
                  {step.detail || step.durationMs !== undefined ? (
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {step.detail}
                      {step.detail && step.durationMs !== undefined
                        ? " · "
                        : ""}
                      {step.durationMs !== undefined
                        ? formatDuration(step.durationMs)
                        : ""}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            {hasActive ? (
              <p className="pb-1 pl-10 text-[11px] text-muted-foreground/80">
                Live — new steps appear here as Genie works.
              </p>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
