"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AppLoader } from "@/components/ui/app-loader";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Brief opening splash on first load of the landing page and the app.
 * Uses the shared branded AppLoader; the curtain slides up to reveal
 * the page. Skipped entirely for reduced-motion users.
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
    }, 1250);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
    };
  }, [reduceMotion]);

  if (reduceMotion) return null;

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          exit={{ y: "-100%" }}
          transition={{ duration: 0.6, ease }}
          className="fixed inset-0 z-[100]"
          aria-hidden
        >
          <AppLoader tone={tone === "ivory" ? "ivory" : "dark"} className="h-full" />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
