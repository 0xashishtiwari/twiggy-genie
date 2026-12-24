"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

const HERO_LANDSCAPE =
  "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=2000&q=80";
const PANEER =
  "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=300&q=80";
const SALAD =
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=300&q=80";

const ease = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  return (
    <section id="top" className="bg-ivory text-forest">
      <div className="mx-auto w-full max-w-[1280px] px-5 pt-32 sm:px-8 sm:pt-40">
        <div className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease }}
            className="text-[44px] font-medium leading-[1.04] tracking-[-0.02em] sm:text-6xl lg:col-span-8 lg:text-[72px]"
          >
            Good food starts with a{" "}
            <em className="font-light italic">conversation.</em>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease }}
            className="space-y-6 lg:col-span-4 lg:pb-2"
          >
            <p className="max-w-[400px] text-[17px] leading-relaxed text-forest/65">
              Discover restaurants, find dishes you love and order naturally
              with your personal AI food companion.
            </p>
            <div className="flex flex-wrap items-center gap-3">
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
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.28, ease }}
          className="relative pb-8 pt-12 sm:pt-16 lg:pb-28"
        >
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-stone-soft sm:aspect-[16/8] lg:aspect-[16/7]">
            <Image
              src={HERO_LANDSCAPE}
              alt="Soft morning light over rolling green hills"
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover"
            />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.55, ease }}
            className="mt-4 rounded-[24px] border border-stone-soft bg-white p-5 shadow-soft sm:absolute sm:-bottom-12 sm:right-8 sm:mt-0 sm:w-[368px] lg:right-12"
          >
            <p className="text-[13px] font-semibold">Genie</p>
            <div className="flex justify-end pt-3">
              <p className="max-w-[85%] rounded-[18px] rounded-br-md bg-forest px-3.5 py-2.5 text-[13px] leading-snug text-ivory">
                Find something delicious under ₹300.
              </p>
            </div>
            <p className="max-w-[92%] pt-2.5 text-[13px] leading-relaxed text-forest/70">
              I found a few options that match your preferences.
            </p>
            <div className="flex gap-2.5 pt-3.5">
              {[
                { src: PANEER, name: "Paneer Masala", price: "₹279" },
                { src: SALAD, name: "Buddha Bowl", price: "₹299" },
              ].map((dish) => (
                <div
                  key={dish.name}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-ivory p-2"
                >
                  <div className="relative size-10 shrink-0 overflow-hidden rounded-xl">
                    <Image
                      src={dish.src}
                      alt={dish.name}
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-[12px] font-medium text-forest">
                      {dish.name}
                    </p>
                    <p className="text-[11.5px] text-forest/55">{dish.price}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
