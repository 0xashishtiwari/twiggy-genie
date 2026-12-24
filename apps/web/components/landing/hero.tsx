"use client";

import { useRef } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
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
  delay: number;
  duration: number;
  driftDuration: number;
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

function makePixels(
  seed: number,
  count: number,
  band: "top" | "bottom" | "left" | "right" | "all",
): PixelBlock[] {
  const rand = mulberry32(seed);
  const blocks: PixelBlock[] = [];
  for (let i = 0; i < count; i++) {
    const color =
      PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "#FF7A3D";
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
      delay: -rand() * 3,
      duration: 4.2 + rand() * 2.4,
      driftDuration: 7 + rand() * 5,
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

function pixelStyle(block: PixelBlock, index: number): React.CSSProperties {
  // Phase the twinkle by horizontal position so a slow wave of light
  // travels across the field instead of blocks blinking at random.
  const waveDelay = -parseFloat(block.left) * 0.045 - (index % 3) * 0.35;
  const transformAnimation =
    index % 5 === 0
      ? `, pixel-drift ${block.driftDuration}s ease-in-out ${waveDelay}s infinite`
      : index % 6 === 0
        ? `, pixel-pulse ${block.driftDuration * 0.8}s ease-in-out ${waveDelay}s infinite`
        : "";
  return {
    left: block.left,
    top: block.top,
    width: block.width,
    height: block.height,
    background: block.background,
    animation: `pixel-twinkle ${block.duration}s ease-in-out ${waveDelay}s infinite${transformAnimation}`,
    willChange: "opacity, transform",
  };
}

export function PixelStrip({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`relative overflow-hidden ${className}`}>
      {STRIP_PIXELS.map((block, i) => (
        <span
          key={i}
          className="absolute rounded-[2px]"
          style={pixelStyle(block, i)}
        />
      ))}
    </div>
  );
}

const HEADLINE_LINES: string[][] = [
  ["Good", "food,"],
  ["ordered", "by", "talking"],
];

export function Hero() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const reduceMotion = useReducedMotion();

  // Scroll parallax: pixel frame scales and drifts away, content lifts and fades.
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const frameY = useTransform(scrollYProgress, [0, 1], [0, 90]);
  const frameScale = useTransform(scrollYProgress, [0, 1], [1, 1.06]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.25]);

  // Pointer parallax with spring smoothing. Disabled for reduced motion.
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const framePointerX = useSpring(useTransform(pointerX, (v) => v * 14), {
    stiffness: 60,
    damping: 18,
  });
  const framePointerY = useSpring(useTransform(pointerY, (v) => v * 10), {
    stiffness: 60,
    damping: 18,
  });
  const contentPointerX = useSpring(useTransform(pointerX, (v) => v * -18), {
    stiffness: 60,
    damping: 18,
  });
  const contentPointerY = useSpring(useTransform(pointerY, (v) => v * -12), {
    stiffness: 60,
    damping: 18,
  });

  const handlePointerMove = (event: React.MouseEvent<HTMLElement>) => {
    if (reduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
  };

  return (
    <section
      id="top"
      ref={sectionRef}
      onMouseMove={handlePointerMove}
      className="relative flex min-h-svh items-center justify-center overflow-hidden bg-white px-5 pb-24 pt-32 text-neutral-950"
    >
      <motion.div
        aria-hidden
        style={reduceMotion ? undefined : { y: frameY, scale: frameScale }}
        className="absolute inset-0"
      >
        <motion.div
          style={reduceMotion ? undefined : { x: framePointerX, y: framePointerY }}
          className="absolute inset-0"
        >
          {FRAME_PIXELS.map((block, i) => (
            <span
              key={i}
              className="absolute rounded-[2px]"
              style={pixelStyle(block, i)}
            />
          ))}
        </motion.div>
      </motion.div>

      <a
        href="#how"
        aria-label="Scroll to how it works"
        className="absolute bottom-10 right-10 z-10 hidden size-28 items-center justify-center lg:flex"
      >
        <svg
          viewBox="0 0 100 100"
          aria-hidden
          className="absolute inset-0 h-full w-full"
          style={{ animation: "spin-slow 18s linear infinite" }}
        >
          <defs>
            <path
              id="badge-circle"
              d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0"
              fill="none"
            />
          </defs>
          <text
            className="fill-neutral-900 text-[9.5px] font-semibold"
            style={{ letterSpacing: "2.6px" }}
          >
            <textPath href="#badge-circle">
              ORDER BY TALKING · TWIGGY GENIE ·
            </textPath>
          </text>
        </svg>
        <ArrowDown className="relative size-5 text-neutral-900" aria-hidden />
      </a>

      <span
        aria-hidden
        className="absolute right-5 top-1/2 z-10 hidden -translate-y-1/2 text-[11px] font-semibold tracking-[0.18em] text-neutral-900 [writing-mode:vertical-rl] xl:block"
      >
        Food, by conversation
      </span>

      <motion.div
        style={reduceMotion ? undefined : { y: contentY, opacity: contentOpacity }}
        className="relative z-10 w-full"
      >
        <motion.div
          style={reduceMotion ? undefined : { x: contentPointerX, y: contentPointerY }}
          className="mx-auto w-full max-w-[980px] text-center"
        >
          <h1 className="font-serif text-[17vw] italic leading-[0.98] tracking-[-0.015em] sm:text-7xl lg:text-[104px]">
            {HEADLINE_LINES.map((line, lineIndex) => (
              <span key={lineIndex} className="block">
                {line.map((word, wordIndex) => (
                  <span
                    key={wordIndex}
                    className="inline-block overflow-hidden pb-[0.08em] align-top"
                  >
                    <motion.span
                      initial={{ y: "115%", rotate: 3 }}
                      animate={{ y: "0%", rotate: 0 }}
                      transition={{
                        duration: 0.85,
                        delay: 0.15 + lineIndex * 0.22 + wordIndex * 0.11,
                        ease,
                      }}
                      className="inline-block origin-left will-change-transform"
                    >
                      {word}
                      {wordIndex < line.length - 1 ? "\u00A0" : ""}
                    </motion.span>
                  </span>
                ))}
              </span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.85, ease }}
            className="mx-auto max-w-[520px] pt-7 text-[16px] leading-relaxed text-neutral-700 sm:text-[17px]"
          >
            Twiggy Genie brings food ordering into AI conversations. Ask in
            natural language, and Genie checks restaurants, menus, diet,
            allergens and budget, builds your cart, and waits for your
            approval before anything is placed.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1, ease }}
            className="flex flex-wrap items-center justify-center gap-2.5 pt-9"
          >
            <Link
              href="/chat"
              className="inline-flex h-12 items-center rounded-full bg-neutral-950 px-6 text-[15px] font-medium text-white transition hover:bg-neutral-800 active:scale-[0.98]"
            >
              Meet your Genie
            </Link>
            <Link
              href="/chat"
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

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 1.15, ease }}
            className="pt-6 text-[12.5px] tracking-wide text-neutral-500"
          >
            Works through Claude, ChatGPT, Gemini, or right here in Genie.
          </motion.p>
        </motion.div>
      </motion.div>
    </section>
  );
}
