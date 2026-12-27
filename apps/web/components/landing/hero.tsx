"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronDown } from "lucide-react";
import {
  PIXEL_COLORS,
  mulberry32,
  pixelStyle,
  type PixelBlock,
} from "./pixel-field";

gsap.registerPlugin(ScrollTrigger);

/**
 * Dense stepped pixel clusters hugging the edges and corners, with
 * small speckles spilling into the falloff zone, like dithered clouds.
 * Density is deliberately restrained so the field frames the
 * headline instead of competing with it.
 */
function makeFramePixels(seed: number, count: number): PixelBlock[] {
  const rand = mulberry32(seed);
  const blocks: PixelBlock[] = [];
  let guard = 0;
  while (blocks.length < count && guard < count * 30) {
    guard += 1;
    const x = rand() * 100;
    const y = rand() * 100;
    const edgeDist = Math.min(x, 100 - x, y * 0.75, (100 - y) * 0.75);
    const cornerBias = x < 22 || x > 78;
    const threshold = cornerBias ? 24 : 15;
    if (edgeDist > threshold) continue;

    const color =
      PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "var(--color-pixel-1)";
    blocks.push({
      left: `${x}%`,
      top: `${y}%`,
      width: Math.round(12 + rand() * 52),
      height: Math.round(9 + rand() * 24),
      background: color,
      delay: -rand() * 3,
      duration: 4.2 + rand() * 2.4,
      driftDuration: 7 + rand() * 5,
    });
  }
  return blocks;
}

function makeSpeckles(seed: number, count: number): PixelBlock[] {
  const rand = mulberry32(seed);
  const blocks: PixelBlock[] = [];
  let guard = 0;
  while (blocks.length < count && guard < count * 40) {
    guard += 1;
    const x = rand() * 100;
    const y = rand() * 100;
    const edgeDist = Math.min(x, 100 - x, y * 0.75, (100 - y) * 0.75);
    if (edgeDist > 30) continue;

    const color =
      PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "var(--color-pixel-3)";
    blocks.push({
      left: `${x}%`,
      top: `${y}%`,
      width: Math.round(3 + rand() * 6),
      height: Math.round(3 + rand() * 6),
      background: color,
      delay: -rand() * 3,
      duration: 3.4 + rand() * 2.4,
      driftDuration: 6 + rand() * 4,
    });
  }
  return blocks;
}

const FRAME_PIXELS: PixelBlock[] = [
  ...makeFramePixels(11, 150),
  ...makeSpeckles(23, 50),
];

// The inline pixel chip inside the headline.
const CHIP_CELLS: string[] = (() => {
  const rand = mulberry32(7);
  return Array.from({ length: 12 }, () => {
    if (rand() > 0.88) return "transparent";
    return PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "var(--color-pixel-1)";
  });
})();

const HEADLINE_LINES: string[][] = [
  ["Good", "__CHIP__", "food,"],
  ["ordered", "by", "talking"],
];

export function Hero() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const frameInnerRef = useRef<HTMLDivElement | null>(null);
  const contentInnerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let cleanupPointer: (() => void) | undefined;

    const ctx = gsap.context(() => {
      const words = gsap.utils.toArray<HTMLElement>(".hero-word");

      // Entrance: headline words rise through their masks, then the
      // paragraph, calls to action and trust points fade in.
      gsap.fromTo(
        words,
        { yPercent: 115, rotate: 3 },
        {
          yPercent: 0,
          rotate: 0,
          duration: 0.9,
          stagger: 0.09,
          ease: "power4.out",
          delay: 0.15,
        },
      );
      // Gentle scroll parallax without pinning: the frame drifts and
      // scales slightly as the hero leaves, content stays readable
      // throughout (no fade-out).
      gsap.to(frameRef.current, {
        y: 60,
        scale: 1.05,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom top",
          scrub: 0.6,
        },
      });
      gsap.to(contentInnerRef.current, {
        y: -24,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom top",
          scrub: 0.6,
        },
      });

      // Subtle pointer parallax on hover-capable devices only.
      const section = sectionRef.current;
      if (section && window.matchMedia("(hover: hover)").matches) {
        const frameX = gsap.quickTo(frameInnerRef.current, "x", {
          duration: 0.7,
          ease: "power3",
        });
        const frameY = gsap.quickTo(frameInnerRef.current, "y", {
          duration: 0.7,
          ease: "power3",
        });
        const contentX = gsap.quickTo(contentInnerRef.current, "x", {
          duration: 0.7,
          ease: "power3",
        });
        const contentY = gsap.quickTo(contentInnerRef.current, "y", {
          duration: 0.7,
          ease: "power3",
        });
        const onMove = (event: MouseEvent) => {
          const rect = section.getBoundingClientRect();
          const nx = (event.clientX - rect.left) / rect.width - 0.5;
          const ny = (event.clientY - rect.top) / rect.height - 0.5;
          frameX(nx * 7);
          frameY(ny * 5);
          contentX(nx * -9);
          contentY(ny * -6);
        };
        section.addEventListener("mousemove", onMove);
        cleanupPointer = () => section.removeEventListener("mousemove", onMove);
      }
    }, sectionRef);

    return () => {
      ctx.revert();
      cleanupPointer?.();
    };
  }, []);

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative bg-surface text-foreground"
    >
      <div className="relative flex min-h-svh items-center justify-center overflow-hidden px-5 py-32">
        <div ref={frameRef} aria-hidden className="absolute inset-0 opacity-75">
          <div ref={frameInnerRef} className="absolute inset-0">
            {FRAME_PIXELS.map((block, i) => (
              <span
                key={i}
                className="absolute rounded-[2px]"
                style={pixelStyle(block, i)}
              />
            ))}
          </div>
        </div>

        <div
          aria-hidden
          className="absolute right-0 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center gap-2 bg-surface px-2.5 py-3 xl:flex"
        >
          <span className="text-[14px] font-bold leading-none text-foreground">
            TG
          </span>
          <span className="text-[11px] font-semibold tracking-[0.18em] text-foreground [writing-mode:vertical-rl]">
            Food, by conversation
          </span>
        </div>

        <div ref={contentInnerRef} className="relative z-10 w-full">
          <div className="mx-auto w-full max-w-[1240px] text-center">
            <h1 className="font-serif text-[clamp(2.4rem,9.5vw,7rem)] font-bold italic leading-[0.98] tracking-[-0.02em]">
              {HEADLINE_LINES.map((line, lineIndex) => (
                <span key={lineIndex} className="block">
                  {line.map((word, wordIndex) =>
                    word === "__CHIP__" ? (
                      <span
                        key="chip"
                        className="mx-[0.06em] inline-block origin-center align-[-0.04em]"
                      >
                        <span className="relative block size-[0.58em]">
                          <span className="absolute inset-0 grid grid-cols-4 grid-rows-3 gap-[2px]">
                            {CHIP_CELLS.map((color, cellIndex) => (
                              <span
                                key={cellIndex}
                                className="rounded-[1px]"
                                style={{ background: color }}
                              />
                            ))}
                          </span>
                        </span>
                      </span>
                    ) : (
                      <span
                        key={wordIndex}
                        className="-mb-[0.18em] inline-block overflow-hidden pb-[0.18em] align-top"
                      >
                        <span className="hero-word inline-block origin-left will-change-transform">
                          {word}
                          {wordIndex < line.length - 1 ? "\u00A0" : ""}
                        </span>
                      </span>
                    ),
                  )}
                </span>
              ))}
            </h1>
          </div>
        </div>

        <a
          href="#discover"
          aria-label="Scroll to discover"
          className="absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 text-[11px] font-medium uppercase tracking-[0.18em] text-foreground-faint transition hover:text-foreground md:flex"
        >
          Scroll
          <ChevronDown className="size-4 animate-bounce" aria-hidden />
        </a>
      </div>
    </section>
  );
}
