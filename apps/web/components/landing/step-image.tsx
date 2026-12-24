"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { UtensilsCrossed } from "lucide-react";

const FALLBACK_SRC =
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1400&q=80";

interface StepImageProps {
  src: string;
  alt: string;
}

/**
 * Image with a guaranteed fallback. If the primary photo fails to load,
 * a verified second photo is used instead of leaving an empty frame
 * with stray alt text.
 */
export function StepImage({ src, alt }: StepImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [failed, setFailed] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ["start end", "end start"],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ["-6%", "6%"]);

  if (failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-stone-soft text-forest/35">
        <UtensilsCrossed className="size-10" aria-hidden />
      </div>
    );
  }

  return (
    <motion.div
      ref={frameRef}
      initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
      whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-0"
    >
      <motion.div
        style={reduceMotion ? undefined : { y: imageY }}
        className="absolute inset-0 scale-[1.14] will-change-transform"
      >
        <Image
          src={currentSrc}
          alt={alt}
          fill
          sizes="(max-width: 1024px) 100vw, 640px"
          className="object-cover"
          onError={() => {
            if (currentSrc !== FALLBACK_SRC) {
              setCurrentSrc(FALLBACK_SRC);
            } else {
              setFailed(true);
            }
          }}
        />
      </motion.div>
    </motion.div>
  );
}
