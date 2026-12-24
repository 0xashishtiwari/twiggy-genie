"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const PIXEL_COLORS = [
  "#0091FF",
  "#0091FF",
  "#4DB2FF",
  "#7CC4FF",
  "#A9D8FF",
  "#D6EEFF",
  "#0077DD",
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
      PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "#0091FF";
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

/**
 * Dense stepped pixel clusters hugging the edges and corners, with
 * small speckles spilling into the falloff zone, like dithered clouds.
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
      PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "#0091FF";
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
      PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "#7CC4FF";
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
  ...makeFramePixels(11, 340),
  ...makeSpeckles(23, 160),
];

const STRIP_PIXELS: PixelBlock[] = makePixels(97, 90, "all");

// The inline pixel chip inside the headline. It grows on scroll and
// hands over to the full pixel frame as the headline words fade out.
const CHIP_CELLS: string[] = (() => {
  const rand = mulberry32(7);
  return Array.from({ length: 12 }, () => {
    if (rand() > 0.88) return "transparent";
    return PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "#0091FF";
  });
})();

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
  ["Good", "__CHIP__", "food,"],
  ["ordered", "by", "talking"],
];

export function Hero() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const frameInnerRef = useRef<HTMLDivElement | null>(null);
  const contentInnerRef = useRef<HTMLDivElement | null>(null);
  const chipRef = useRef<HTMLSpanElement | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let cleanupPointer: (() => void) | undefined;

    const ctx = gsap.context(() => {
      const words = gsap.utils.toArray<HTMLElement>(".hero-word");

      // Entrance: headline words rise through their masks, paragraph fades in.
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
      gsap.fromTo(
        paragraphRef.current,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.6, delay: 0.75, ease: "power3.out" },
      );

      // Scroll sequence: words fade and lift away, the inline pixel
      // chip expands into a large square, the frame dips then returns
      // at full strength, and the headline comes back faded.
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "+=120%",
          scrub: 0.6,
          pin: true,
        },
      });

      tl.to(words, { opacity: 0, y: -70, stagger: 0.04, duration: 0.3, ease: "power1.in" }, 0.05)
        .to(chipRef.current, { scale: 5, duration: 0.45, ease: "power2.inOut" }, 0)
        .to(chipRef.current, { opacity: 0, duration: 0.2, ease: "power1.out" }, 0.45)
        .to(frameRef.current, { y: 110, scale: 1.06, duration: 1, ease: "none" }, 0)
        .to(frameRef.current, { opacity: 0.3, duration: 0.3, ease: "power1.inOut" }, 0.05)
        .to(frameRef.current, { opacity: 1, duration: 0.35, ease: "power1.out" }, 0.4)
        .to(paragraphRef.current, { y: -24, duration: 1, ease: "none" }, 0)
        .fromTo(
          words,
          { opacity: 0, y: 40 },
          {
            opacity: 0.5,
            y: 0,
            stagger: 0.05,
            duration: 0.18,
            ease: "power1.out",
            immediateRender: false,
          },
          0.8,
        );

      // Pointer parallax with eased quickTo followers, cleaned up with
      // the context on unmount.
      const section = sectionRef.current;
      if (section) {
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
          frameX(nx * 14);
          frameY(ny * 10);
          contentX(nx * -18);
          contentY(ny * -12);
        };
        section.addEventListener("mousemove", onMove);
        cleanupPointer = () =>
          section.removeEventListener("mousemove", onMove);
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
      className="relative bg-white text-neutral-950"
    >
      <div className="relative flex h-svh items-center justify-center overflow-hidden px-5">
        <div ref={frameRef} aria-hidden className="absolute inset-0">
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
          className="absolute right-0 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center gap-2 bg-white px-2.5 py-3 xl:flex"
        >
          <span className="text-[14px] font-bold leading-none text-neutral-950">
            TG
          </span>
          <span className="text-[11px] font-semibold tracking-[0.18em] text-neutral-900 [writing-mode:vertical-rl]">
            Food, by conversation
          </span>
        </div>

        <div ref={contentInnerRef} className="relative z-10 w-full">
          <div className="mx-auto w-full max-w-[1240px] text-center">
            <h1 className="font-serif text-[clamp(2.4rem,10.5vw,8.5rem)] font-bold italic leading-[0.98] tracking-[-0.02em]">
              {HEADLINE_LINES.map((line, lineIndex) => (
                <span key={lineIndex} className="block">
                  {line.map((word, wordIndex) =>
                    word === "__CHIP__" ? (
                      <span
                        key="chip"
                        ref={chipRef}
                        className="mx-[0.06em] inline-block origin-center align-[-0.04em] will-change-transform"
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

            <p
              ref={paragraphRef}
              className="mx-auto max-w-[560px] pt-7 text-[16px] leading-relaxed text-neutral-700 sm:text-[17px]"
            >
              Twiggy Genie brings food ordering into AI conversations. Ask in
              natural language, and Genie checks restaurants, menus, diet,
              allergens and budget, builds your cart, and waits for your
              approval before anything is placed.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
