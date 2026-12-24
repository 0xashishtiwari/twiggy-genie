"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles } from "lucide-react";
import { PixelStrip } from "@/components/landing/pixel-field";

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white font-sans text-neutral-950">
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="px-4 pt-4 sm:px-6 sm:pt-5"
      >
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-full bg-white p-1.5 pr-4 shadow-[0_12px_40px_rgba(0,0,0,0.12)] ring-1 ring-black/5"
            aria-label="Twiggy Genie home"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-neutral-950 text-white">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">
              Twiggy Genie
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-950"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to home
          </Link>
        </div>
      </motion.header>

      <main className="flex flex-1 items-center justify-center px-5 py-16 sm:py-20">
        {children}
      </main>

      <PixelStrip className="h-20 shrink-0 sm:h-24" />
    </div>
  );
}
