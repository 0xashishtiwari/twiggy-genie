"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "./reveal";
import { PixelStrip } from "./pixel-field";

export function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-surface pb-0 pt-24 text-foreground sm:pt-32">
      <Reveal className="mx-auto w-full max-w-[980px] px-5 text-center sm:px-8">
        <h2 className="font-serif text-5xl italic leading-[1.05] tracking-[-0.01em] sm:text-7xl">
          Tell Genie what you want for dinner.
        </h2>
        <p className="mx-auto max-w-[460px] pt-6 text-[16.5px] leading-relaxed text-muted-foreground">
          Say the dish, your budget, and what you avoid. Genie searches live
          menus, checks your profile, and builds a preview. Nothing is
          ordered until you confirm it.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-9">
          <motion.a
            href="/chat"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-7 text-[15px] font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Start ordering
            <ArrowUpRight className="size-4" />
          </motion.a>
          <a
            href="#how"
            className="inline-flex h-12 items-center rounded-full border border-primary/15 bg-surface px-7 text-[15px] font-medium text-foreground transition hover:border-primary/35 hover:bg-subtle active:scale-[0.98]"
          >
            See how it works
          </a>
        </div>
        <p className="pt-6 text-[12.5px] text-foreground-muted">
          Free to try. Orders go through only when you confirm.
        </p>
      </Reveal>

      <PixelStrip className="mt-14 h-10" />
    </section>
  );
}
