"use client";

import { useState } from "react";
import Image from "next/image";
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

  if (failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-stone-soft text-forest/35">
        <UtensilsCrossed className="size-10" aria-hidden />
      </div>
    );
  }

  return (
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
  );
}
