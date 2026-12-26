"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Brief opening curtain used on first load of the landing page and the app.
 * Skipped entirely for reduced-motion users.
 */
export function OpeningIntro({ tone = "app" }: { tone?: "app" | "ivory" }) {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (reduceMotion) {
      setVisible(false);
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => {
      setVisible(false);
      document.body.style.overflow = previousOverflow;
    }, 1050);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
    };
  }, [reduceMotion]);

  if (reduceMotion) return null;

  const dark = tone === "ivory";

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          exit={{ y: "-100%" }}
          transition={{ duration: 0.65, ease }}
          className={cn(
            "fixed inset-0 z-[100] flex flex-col items-center justify-center",
            dark ? "bg-ivory text-forest" : "bg-background text-foreground",
          )}
          aria-hidden
        >
          <motion.span
            initial={{ opacity: 0, scale: 0.85, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, ease }}
            className={cn(
              "flex size-14 items-center justify-center rounded-[18px] shadow-soft",
              dark
                ? "bg-forest text-ivory"
                : "bg-gradient-to-br from-forest to-accent text-white shadow-[0_8px_24px_rgba(38,53,43,0.35)]",
            )}
          >
            <Sparkles className="size-6" />
          </motion.span>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12, ease }}
            className="pt-5 text-[22px] font-semibold tracking-tight"
          >
            Twiggy Genie
          </motion.p>

          <div
            className={cn(
              "mt-6 h-[3px] w-[120px] overflow-hidden rounded-full",
              dark ? "bg-stone-soft" : "bg-muted",
            )}
          >
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "0%" }}
              transition={{ duration: 0.85, delay: 0.15, ease }}
              className={cn(
                "h-full w-full rounded-full",
                dark ? "bg-forest" : "bg-accent",
              )}
            />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
