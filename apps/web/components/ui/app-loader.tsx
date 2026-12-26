"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

interface AppLoaderProps {
  /** Small status caption under the wordmark, e.g. "Welcome back". */
  label?: string;
  /** "dark" for the app shell, "ivory" for the landing page. */
  tone?: "dark" | "ivory";
  className?: string;
}

/**
 * Branded loading screen: glowing logo orb with orbiting ring,
 * staggered wordmark reveal, indeterminate lime bar and bouncing
 * dots. Replaces the old plain spinner screens (opening splash and
 * auth session check) with one consistent treatment.
 */
export function AppLoader({
  label,
  tone = "dark",
  className,
}: AppLoaderProps) {
  const reduceMotion = useReducedMotion();
  const ivory = tone === "ivory";
  const word = "TwiggyGenie";

  return (
    <div
      role="status"
      aria-label={label ? `${label}…` : "Loading Twiggy Genie"}
      className={cn(
        "flex flex-col items-center justify-center px-5",
        ivory ? "bg-ivory text-forest" : "chat-bg text-white",
        className,
      )}
    >
      {/* Logo orb with pulsing rings + orbiting dashed ring */}
      <div className="relative flex size-24 items-center justify-center">
        {!reduceMotion ? (
          <>
            <motion.span
              className={cn(
                "absolute inset-0 rounded-full",
                ivory ? "bg-forest/15" : "bg-pop/20",
              )}
              animate={{ scale: [1, 1.55, 1.55], opacity: [0.7, 0, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
              aria-hidden
            />
            <motion.span
              className={cn(
                "absolute inset-0 rounded-full",
                ivory ? "bg-forest/10" : "bg-pop/15",
              )}
              animate={{ scale: [1, 1.55, 1.55], opacity: [0.6, 0, 0] }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                ease: "easeOut",
                delay: 0.7,
              }}
              aria-hidden
            />
            <motion.span
              className={cn(
                "absolute -inset-2.5 rounded-full border border-dashed",
                ivory ? "border-forest/25" : "border-pop/35",
              )}
              animate={{ rotate: 360 }}
              transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
              aria-hidden
            />
          </>
        ) : null}
        <motion.span
          initial={{ opacity: 0, scale: 0.8, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0, y: reduceMotion ? 0 : [0, -3, 0] }}
          transition={{
            opacity: { duration: 0.45, ease },
            scale: { duration: 0.45, ease },
            rotate: { duration: 0.45, ease },
            y: { duration: 2.4, repeat: Infinity, ease: "easeInOut" },
          }}
          className={cn(
            "relative flex size-[68px] items-center justify-center rounded-[22px]",
            ivory
              ? "bg-forest text-ivory shadow-[0_14px_36px_rgba(38,53,43,0.35)]"
              : "bg-pop text-pop-ink shadow-[0_14px_40px_rgba(183,240,74,0.4)]",
          )}
        >
          <Sparkles className="size-8" aria-hidden />
        </motion.span>
      </div>

      {/* Wordmark with staggered letter reveal */}
      <p className="flex pt-7 text-[26px] font-extrabold leading-none tracking-tight">
        {word.split("").map((char, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 + i * 0.045, ease }}
            className={cn(
              i >= 6 && (ivory ? "text-accent" : "text-pop"),
            )}
          >
            {char}
          </motion.span>
        ))}
      </p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.65 }}
        className={cn(
          "pt-2 text-[11px] font-semibold uppercase tracking-[0.22em]",
          ivory ? "text-forest/50" : "text-white/40",
        )}
      >
        Your AI food assistant
      </motion.p>

      {/* Indeterminate progress bar */}
      <div
        className={cn(
          "mt-8 h-1 w-44 overflow-hidden rounded-full",
          ivory ? "bg-forest/12" : "bg-white/10",
        )}
        aria-hidden
      >
        {reduceMotion ? (
          <div
            className={cn(
              "h-full w-full rounded-full",
              ivory ? "bg-forest" : "bg-pop",
            )}
          />
        ) : (
          <motion.div
            className={cn(
              "h-full w-[38%] rounded-full",
              ivory
                ? "bg-gradient-to-r from-forest/40 to-forest"
                : "bg-gradient-to-r from-pop-dark to-pop shadow-[0_0_12px_rgba(183,240,74,0.7)]",
            )}
            animate={{ x: ["-110%", "300%"] }}
            transition={{ duration: 1.15, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </div>

      {/* Status caption with bouncing dots */}
      {label ? (
        <p
          className={cn(
            "flex items-center gap-1 pt-5 text-[13px] font-medium",
            ivory ? "text-forest/60" : "text-white/55",
          )}
        >
          {label}
          <span className="ml-0.5 flex items-center gap-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className={cn(
                  "size-1.5 rounded-full",
                  ivory ? "bg-forest/70" : "bg-pop",
                )}
                animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  delay: i * 0.18,
                  ease: "easeInOut",
                }}
              />
            ))}
          </span>
        </p>
      ) : null}
    </div>
  );
}
