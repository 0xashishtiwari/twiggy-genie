"use client";

import { motion } from "framer-motion";
import { Reveal } from "./reveal";

const RULES = [
  {
    term: "Vegetarian",
    note: "Meat free, first and always, checked on the server",
  },
  {
    term: "Jain",
    note: "Only dishes flagged Jain-friendly, enforced on the server",
  },
  {
    term: "Eggetarian",
    note: "Egg dishes welcome, meat never",
  },
  {
    term: "Non-vegetarian",
    note: "Everything on the menu, labelled veg, egg or non-veg",
  },
  {
    term: "Allergens",
    note: "Dishes that declare your allergens are blocked. If a dish does not say, it is not treated as safe",
  },
  {
    term: "Budget",
    note: "A usual limit you set once, used to shortlist options",
  },
  {
    term: "Big orders",
    note: "Above ₹2,000, Genie asks twice before placing",
  },
];

export function Personalization() {
  return (
    <section id="about" className="bg-surface py-24 text-foreground sm:py-32">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8">
        <Reveal className="mx-auto max-w-[560px] text-center">
          <h2 className="font-serif text-5xl italic leading-[1.05] tracking-[-0.01em] sm:text-6xl">
            House rules.
          </h2>
          <p className="pt-5 text-[17px] leading-relaxed text-muted-foreground">
            Your diet, allergens, city and budget live in your profile. The
            backend checks every dish against them, whichever assistant you
            order through.
          </p>
        </Reveal>

        <div className="mx-auto mt-14 max-w-[860px]">
          {RULES.map((rule, index) => (
            <Reveal key={rule.term} delay={index * 0.07}>
              <div className="flex flex-col gap-1 border-b border-primary/10 py-5 first:border-t sm:flex-row sm:items-baseline sm:gap-0 sm:py-6">
                <h3 className="shrink-0 font-serif text-[24px] italic leading-tight sm:w-[320px] sm:whitespace-nowrap sm:text-[28px]">
                  {rule.term}
                </h3>
                <motion.span
                  aria-hidden
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{
                    duration: 0.9,
                    delay: index * 0.07 + 0.15,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="mx-5 hidden flex-1 origin-left -translate-y-1 border-b-2 border-dotted border-primary/35 sm:block"
                />
                <p className="text-[15px] leading-relaxed text-muted-foreground sm:max-w-[320px] sm:text-right sm:text-[16px]">
                  {rule.note}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
