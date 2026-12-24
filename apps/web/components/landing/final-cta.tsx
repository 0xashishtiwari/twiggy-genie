"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "./reveal";
import { PixelStrip } from "./pixel-field";

export function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-white pb-0 pt-24 text-neutral-950 sm:pt-32">
      <Reveal className="mx-auto w-full max-w-[980px] px-5 text-center sm:px-8">
        <h2 className="font-serif text-5xl italic leading-[1.05] tracking-[-0.01em] sm:text-7xl">
          Your next favourite meal is one conversation away.
        </h2>
        <p className="mx-auto max-w-[460px] pt-6 text-[16.5px] leading-relaxed text-neutral-600">
          Say what you are craving, in Genie or through any compatible
          assistant. Genie searches menus through MCP, builds the preview,
          and waits for your confirmation.
        </p>
        <div className="flex items-center justify-center gap-2.5 pt-9">
          <motion.a
            href="/chat"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            className="inline-flex h-12 items-center rounded-full bg-neutral-950 px-6 text-[15px] font-medium text-white transition-colors hover:bg-neutral-800"
          >
            Start ordering
          </motion.a>
          <motion.a
            href="/chat"
            aria-label="Open Twiggy Genie"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            className="flex size-12 items-center justify-center rounded-full bg-neutral-950 text-white transition-colors hover:bg-neutral-800"
          >
            <ArrowUpRight className="size-5" />
          </motion.a>
        </div>
        <p className="pt-6 text-[12.5px] text-neutral-500">
          Free to try. Orders go through only when you confirm.
        </p>
      </Reveal>

      <PixelStrip className="mt-16 h-28 sm:h-36" />
    </section>
  );
}
