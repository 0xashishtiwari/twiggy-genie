"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUpRight } from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const PIXEL_COLORS = [
  "#FF5A26",
  "#FF7A3D",
  "#FF9E66",
  "#FFB547",
  "#FFD9B8",
  "#F47745",
  "#E85D1F",
  "#FFE8D6",
];

interface PixelBlock {
  left: string;
  top: string;
  width: number;
  height: number;
  background: string;
  opacity: number;
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePixels(seed: number, count: number, band: "top" | "bottom" | "left" | "right" | "all"): PixelBlock[] {
  const rand = mulberry32(seed);
  const blocks: PixelBlock[] = [];
  for (let i = 0; i < count; i++) {
    const color = PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "#FF7A3D";
    const small = rand() > 0.78;
    let left = 0;
    let top = 0;
    let width = small ? 5 + rand() * 8 : 16 + rand() * 84;
    let height = small ? 5 + rand() * 8 : 10 + rand() * 30;

    if (band === "top") {
      left = rand() * 100;
      top = rand() * 15;
    } else if (band === "bottom") {
      left = rand() * 100;
      top = 84 + rand() * 16;
    } else if (band === "left") {
      left = rand() * 9;
      top = 12 + rand() * 76;
      width = small ? width : 10 + rand() * 30;
      height = small ? height : 16 + rand() * 68;
    } else if (band === "right") {
      left = 91 + rand() * 9;
      top = 12 + rand() * 76;
      width = small ? width : 10 + rand() * 30;
      height = small ? height : 16 + rand() * 68;
    } else {
      left = rand() * 100;
      top = rand() * 100;
    }

    blocks.push({
      left: `${left}%`,
      top: `${top}%`,
      width: Math.round(width),
      height: Math.round(height),
      background: color,
      opacity: small ? 0.55 + rand() * 0.3 : 0.75 + rand() * 0.25,
    });
  }
  return blocks;
}

const FRAME_PIXELS: PixelBlock[] = [
  ...makePixels(11, 54, "top"),
  ...makePixels(23, 54, "bottom"),
  ...makePixels(37, 30, "left"),
  ...makePixels(53, 30, "right"),
];

const STRIP_PIXELS: PixelBlock[] = makePixels(97, 90, "all");

export function PixelStrip({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`relative overflow-hidden ${className}`}>
      {STRIP_PIXELS.map((block, i) => (
        <span
          key={i}
          className="absolute rounded-[2px]"
          style={{
            left: block.left,
            top: block.top,
            width: block.width,
            height: block.height,
            background: block.background,
            opacity: block.opacity,
          }}
        />
      ))}
    </div>
  );
}

export function Hero() {
  return (
    <section id="top" className="relative flex min-h-svh items-center justify-center overflow-hidden bg-white px-5 pb-24 pt-32 text-neutral-950">
      <div aria-hidden className="absolute inset-0">
        {FRAME_PIXELS.map((block, i) => (
          <span
            key={i}
            className="absolute rounded-[2px]"
            style={{
              left: block.left,
              top: block.top,
              width: block.width,
              height: block.height,
              background: block.background,
              opacity: block.opacity,
            }}
          />
        ))}
      </div>

      <span
        aria-hidden
        className="absolute right-5 top-1/2 z-10 hidden -translate-y-1/2 text-[11px] font-semibold tracking-[0.18em] text-neutral-900 [writing-mode:vertical-rl] xl:block"
      >
        Food, by conversation
      </span>

      <div className="relative z-10 mx-auto w-full max-w-[980px] text-center">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.35, ease }}
          className="font-serif text-[17vw] italic leading-[0.98] tracking-[-0.015em] sm:text-7xl lg:text-[104px]"
        >
          Good food,
          <br />
          ordered by talking
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.55, ease }}
          className="mx-auto max-w-[520px] pt-7 text-[16px] leading-relaxed text-neutral-700 sm:text-[17px]"
        >
          Twiggy Genie finds restaurants, reads menus and builds your cart
          from a single sentence, so dinner is decided before you open five
          other apps.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7, ease }}
          className="flex flex-wrap items-center justify-center gap-2.5 pt-9"
        >
          <Link
            href="/app"
            className="inline-flex h-12 items-center rounded-full bg-neutral-950 px-6 text-[15px] font-medium text-white transition hover:bg-neutral-800 active:scale-[0.98]"
          >
            Meet your Genie
          </Link>
          <Link
            href="/app"
            aria-label="Open Twiggy Genie"
            className="flex size-12 items-center justify-center rounded-full bg-neutral-950 text-white transition hover:bg-neutral-800 active:scale-[0.95]"
          >
            <ArrowUpRight className="size-5" />
          </Link>
          <Link
            href="#how"
            className="ml-2 inline-flex items-center gap-1.5 text-[14px] font-medium text-neutral-800 underline decoration-neutral-300 underline-offset-4 transition hover:decoration-neutral-900"
          >
            See how it works
            <ArrowDown className="size-4" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
