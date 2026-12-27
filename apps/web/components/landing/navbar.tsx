"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { GenieLogo } from "@/components/ui/genie-logo";

const LINKS = [
  { label: "How it works", href: "#how" },
  { label: "Discover", href: "#discover" },
  { label: "About", href: "#about" },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { scrollY } = useScroll();

  // Slide the floating pill nav away on scroll down, bring it back
  // on scroll up so it never covers content while reading.
  useMotionValueEvent(scrollY, "change", (y) => {
    const previous = scrollY.getPrevious() ?? 0;
    setHidden(y > previous && y > 160);
  });

  return (
    <motion.header
      animate={{ y: hidden && !menuOpen ? "-130%" : "0%" }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4"
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-start justify-between gap-3">
        <div className="pointer-events-auto relative">
          <nav
            aria-label="Primary"
            className="flex items-center gap-1 rounded-full bg-surface p-1.5 shadow-lift ring-1 ring-foreground/5 sm:gap-2 sm:pr-3"
          >
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-full py-0.5 pl-0.5 pr-2"
              aria-label="Twiggy Genie home"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <GenieLogo className="size-4" />
              </span>
              <span className="hidden font-serif text-[19px] font-semibold italic tracking-tight text-foreground sm:inline">
                Twiggy Genie
              </span>
            </Link>

            <ul className="hidden items-center md:flex">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="block rounded-full px-3.5 py-2 text-[14px] text-foreground-secondary transition hover:bg-muted"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="flex size-9 items-center justify-center rounded-full text-foreground transition hover:bg-muted md:hidden cursor-pointer"
            >
              {menuOpen ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          </nav>

          <AnimatePresence initial={false}>
            {menuOpen ? (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-0 top-[calc(100%+8px)] w-56 overflow-hidden rounded-3xl bg-surface shadow-lift ring-1 ring-foreground/5 md:hidden"
              >
                <ul className="p-2">
                  {LINKS.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        className="block rounded-2xl px-3.5 py-2.5 text-[15px] text-foreground-secondary transition hover:bg-muted"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href="/login"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-2xl px-3.5 py-2.5 text-center text-[15px] font-medium text-foreground transition hover:bg-muted"
                    >
                      Log in
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/signup"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-2xl bg-primary px-3.5 py-2.5 text-center text-[15px] font-medium text-primary-foreground"
                    >
                      Sign up free
                    </Link>
                  </li>
                </ul>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <Link
            href="/login"
            className="hidden rounded-full bg-surface/80 px-4 py-2.5 text-[14px] font-medium text-foreground-secondary shadow-lift ring-1 ring-foreground/5 backdrop-blur transition hover:bg-surface sm:block"
          >
            Log in
          </Link>
          <Link
            href="/chat"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4.5 py-2.5 text-[14px] font-medium text-primary-foreground shadow-lift transition hover:bg-primary-hover active:scale-[0.98] sm:px-5"
          >
            Start ordering
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </motion.header>
  );
}
