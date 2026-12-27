"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { GenieLogo } from "@/components/ui/genie-logo";

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface font-sans text-foreground">
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="px-4 pt-4 sm:px-6 sm:pt-5"
      >
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-full bg-surface p-1.5 pr-4 shadow-lift ring-1 ring-foreground/5"
            aria-label="Twiggy Genie home"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <GenieLogo className="size-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">
              Twiggy Genie
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-medium text-foreground-secondary transition hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to home
          </Link>
        </div>
      </motion.header>

      <main className="flex flex-1 items-center justify-center px-5 py-16 sm:py-20">
        {children}
      </main>

    </div>
  );
}
