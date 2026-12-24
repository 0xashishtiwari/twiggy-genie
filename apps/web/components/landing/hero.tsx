"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { VegDot } from "@/components/ui/badge";

const LANDSCAPE =
  "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80";
const BIRYANI =
  "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80";
const PANEER =
  "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=900&q=80";
const SALAD =
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80";
const DESSERT =
  "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=600&q=80";

const ease = [0.22, 1, 0.36, 1] as const;

const SHORTLIST = [
  {
    name: "Paneer Butter Masala",
    meta: "Spice Route · ₹279",
    vegetarian: true,
    image: PANEER,
  },
  {
    name: "Rainbow Buddha Bowl",
    meta: "Green Bowl · ₹299",
    vegetarian: true,
    image: SALAD,
  },
  {
    name: "Gulab Jamun, Pair of 4",
    meta: "Spice Route · ₹129",
    vegetarian: true,
    image: DESSERT,
  },
];

function ArchImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-b-[24px] rounded-t-[999px] bg-stone-soft ${className}`}
    >
      <Image src={src} alt={alt} fill sizes="(max-width: 768px) 50vw, 360px" className="object-cover" />
    </div>
  );
}

export function Hero() {
  return (
    <section id="top" className="bg-ivory text-forest">
      <div className="mx-auto w-full max-w-[1280px] px-5 pb-24 pt-32 sm:px-8 sm:pt-40">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease }}
          className="mx-auto max-w-[920px] text-center"
        >
          <h1 className="text-[46px] font-medium leading-[1.04] tracking-[-0.02em] sm:text-7xl lg:text-[84px]">
            Good food starts with a{" "}
            <em className="font-light italic">conversation.</em>
          </h1>
          <p className="mx-auto max-w-[520px] pt-6 text-[17px] leading-relaxed text-forest/65">
            Discover restaurants, find dishes you love and order naturally
            with your personal AI food companion.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-8">
            <Link
              href="/app"
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-forest px-6 text-[15px] font-medium text-ivory transition hover:bg-forest/90 active:scale-[0.98]"
            >
              Meet your Genie
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="#how"
              className="inline-flex h-12 items-center rounded-full border border-forest/25 px-6 text-[15px] font-medium text-forest transition hover:border-forest/45 active:scale-[0.98]"
            >
              Explore how it works
            </Link>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease }}
          className="mx-auto grid max-w-[1020px] grid-cols-2 items-start gap-3 pt-14 sm:gap-5 lg:grid-cols-3 lg:gap-6"
        >
          <div className="order-1 col-span-2 mx-auto w-full max-w-[300px] sm:max-w-[380px] lg:order-2 lg:col-span-1">
            <ArchImage
              src={LANDSCAPE}
              alt="Soft morning light over rolling green hills"
              className="aspect-[3/4]"
            />
          </div>
          <div className="order-2 lg:order-1 lg:mt-28">
            <ArchImage
              src={BIRYANI}
              alt="Hyderabadi chicken biryani"
              className="aspect-[4/5]"
            />
          </div>
          <div className="order-3 lg:mt-14">
            <ArchImage
              src={PANEER}
              alt="Paneer butter masala in a copper bowl"
              className="aspect-[4/5]"
            />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.5, ease }}
          className="mx-auto max-w-[740px] pt-14"
        >
          <div className="flex items-baseline gap-4 sm:gap-6">
            <span className="w-14 shrink-0 text-[13px] text-forest/50">You</span>
            <p className="text-[20px] leading-snug sm:text-[26px]">
              Find something delicious under ₹300.
            </p>
          </div>
          <div className="flex items-baseline gap-4 pt-4 sm:gap-6">
            <span className="w-14 shrink-0 text-[13px] font-medium text-forest/70">
              Genie
            </span>
            <p className="text-[20px] leading-snug text-forest/75 sm:text-[26px]">
              Three options in budget. Paneer butter masala, rated 4.8, is the
              strongest match.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-8 sm:gap-4">
            {SHORTLIST.map((dish) => (
              <div key={dish.name}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-stone-soft">
                  <Image
                    src={dish.image}
                    alt={dish.name}
                    fill
                    sizes="(max-width: 768px) 33vw, 240px"
                    className="object-cover"
                  />
                </div>
                <div className="flex items-start gap-1.5 pt-2.5">
                  <p className="min-w-0 truncate text-[12.5px] font-medium leading-tight sm:text-[13.5px]">
                    {dish.name}
                  </p>
                  <span className="mt-0.5 shrink-0">
                    <VegDot vegetarian={dish.vegetarian} />
                  </span>
                </div>
                <p className="pt-0.5 text-[11.5px] text-forest/55 sm:text-[12.5px]">
                  {dish.meta}
                </p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
