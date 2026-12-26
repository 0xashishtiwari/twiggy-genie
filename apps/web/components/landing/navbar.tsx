"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { ArrowUpRight, Menu, Sparkles, X } from "lucide-react";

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
            className="flex items-center gap-1 rounded-full bg-white p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.14)] ring-1 ring-black/5 sm:gap-2 sm:pr-3"
          >
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-full py-0.5 pl-0.5 pr-2"
              aria-label="Twiggy Genie home"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-neutral-950 text-white">
                <Sparkles className="size-4" aria-hidden />
              </span>
              <span className="hidden font-serif text-[19px] font-semibold italic tracking-tight text-neutral-950 sm:inline">
                Twiggy Genie
              </span>
            </Link>

            <ul className="hidden items-center md:flex">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="block rounded-full px-3.5 py-2 text-[14px] text-neutral-800 transition hover:bg-neutral-100"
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
              className="flex size-9 items-center justify-center rounded-full text-neutral-900 transition hover:bg-neutral-100 md:hidden cursor-pointer"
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
                className="absolute left-0 top-[calc(100%+8px)] w-56 overflow-hidden rounded-3xl bg-white shadow-[0_20px_50px_rgba(0,0,0,0.18)] ring-1 ring-black/5 md:hidden"
              >
                <ul className="p-2">
                  {LINKS.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        className="block rounded-2xl px-3.5 py-2.5 text-[15px] text-neutral-800 transition hover:bg-neutral-100"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href="/login"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-2xl px-3.5 py-2.5 text-center text-[15px] font-medium text-neutral-950 transition hover:bg-neutral-100"
                    >
                      Log in
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/signup"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-2xl bg-neutral-950 px-3.5 py-2.5 text-center text-[15px] font-medium text-white"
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
            className="hidden rounded-full bg-white/80 px-4 py-2.5 text-[14px] font-medium text-neutral-800 shadow-[0_12px_40px_rgba(0,0,0,0.12)] ring-1 ring-black/5 backdrop-blur transition hover:bg-white sm:block"
          >
            Log in
          </Link>
          <Link
            href="/chat"
            className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4.5 py-2.5 text-[14px] font-medium text-white shadow-[0_12px_40px_rgba(0,0,0,0.18)] transition hover:bg-neutral-800 active:scale-[0.98] sm:px-5"
          >
            Start ordering
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </motion.header>
  );
}
