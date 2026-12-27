"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { useState } from "react";
import type { ToolStep } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  return `${seconds >= 10 ? Math.round(seconds) : seconds.toFixed(1)}s`;
}

/**
 * Readable tool-call trace. Collapsed by default: the header pill
 * shows the live step (or the completed summary) with progress, and
 * expanding reveals each step with its outcome detail and duration.
 */
export function ToolActivity({ steps }: { steps: ToolStep[] }) {
  const doneCount = steps.filter(
    (s) => s.status === "done" || s.status === "error",
  ).length;
  const allDone = steps.length > 0 && doneCount === steps.length;
  const hasActive = steps.some((s) => s.status === "active");
  // Collapsed by default: the header pill already shows the live
  // step, so auto-opening only repeated the same label in the list.
  const [open, setOpen] = useState(false);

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
          "flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border bg-surface/80 py-2.5 pl-3 pr-2.5 text-left shadow-xs backdrop-blur-sm transition-colors duration-200 hover:bg-muted/50",
          hasError && !allDone ? "border-destructive/25" : "border-border",
        )}
      >
        {allDone ? (
          <span
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full",
              hasError ? "bg-destructive text-primary-foreground" : "bg-primary text-primary-foreground",
            )}
          >
            {hasError ? <X className="size-3" /> : <Check className="size-3" />}
          </span>
        ) : (
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted ring-1 ring-border">
            <Loader2 className="size-3 animate-spin text-primary" />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-muted-foreground">
          {allDone ? (
            <>
              <span className="font-semibold text-foreground-secondary">
                Completed
              </span>
              {" · "}
              {summary}
            </>
          ) : open ? (
            "Working"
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
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-border"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progress"
        >
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary to-warning"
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
                className="absolute bottom-2 left-[13px] top-2 w-px bg-border"
                aria-hidden
              />
              {steps.map((step) => (
                <li
                  key={step.id}
                  className="relative flex items-center gap-3 text-[13px]"
                >
                  {step.status === "done" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift">
                      <Check className="size-3" />
                    </span>
                  ) : step.status === "error" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-destructive text-primary-foreground shadow-lift">
                      <X className="size-3" />
                    </span>
                  ) : step.status === "active" ? (
                    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
                      <Loader2 className="size-3 animate-spin text-primary" />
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
                      step.status === "error" && "text-destructive",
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
                New steps appear here as Genie works.
              </p>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
