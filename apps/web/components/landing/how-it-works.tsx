import Image from "next/image";
import { Reveal } from "./reveal";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    index: "01",
    title: "Tell us what you crave.",
    copy: "A dish, a cuisine, a budget or just a mood. Type it the way you would say it to a friend. Genie handles the searching.",
    quote: "“Paneer dishes under ₹300, nothing too spicy.”",
    image:
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1400&q=80",
    alt: "Friends cooking together in a warm kitchen",
  },
  {
    index: "02",
    title: "Discover something you love.",
    copy: "Genie checks ratings, delivery times and allergen flags, then returns a short list you can actually choose from.",
    quote: "“Rated 4.8, arrives in about 30 minutes, and no peanuts.”",
    image:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=80",
    alt: "A calm, welcoming restaurant interior",
  },
  {
    index: "03",
    title: "Review, confirm and enjoy.",
    copy: "Your picks go into an order preview with the full total. Nothing is placed until you confirm it.",
    quote: "“The preview shows ₹558 all in. Your call, always.”",
    image:
      "https://images.unsplash.com/photo-1466978913421-501180b1ec04?auto=format&fit=crop&w=1400&q=80",
    alt: "An evening dinner table set under warm lights",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="bg-ivory py-24 text-forest sm:py-32">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8">
        <Reveal className="max-w-[640px]">
          <h2 className="text-4xl font-medium leading-[1.08] tracking-[-0.02em] sm:text-5xl">
            From craving to confirmation.
          </h2>
        </Reveal>

        <div className="pt-16 sm:pt-20">
          {STEPS.map((step, i) => (
            <Reveal key={step.index} delay={0.05}>
              <div
                className={cn(
                  "grid items-center gap-10 border-t border-stone-soft py-14 last:pb-0 sm:py-16 lg:grid-cols-2 lg:gap-20",
                )}
              >
                <div className={cn(i % 2 === 1 && "lg:order-2")}>
                  <p className="text-[13px] font-medium tracking-[0.25em] text-sage-dark">
                    {step.index}
                  </p>
                  <h3 className="pt-4 text-3xl font-medium leading-tight tracking-[-0.01em] sm:text-[40px]">
                    {step.title}
                  </h3>
                  <p className="max-w-[460px] pt-4 text-[16.5px] leading-relaxed text-forest/65">
                    {step.copy}
                  </p>
                  <blockquote className="mt-7 max-w-[440px] border-l-2 border-sage pl-4 text-[15px] leading-relaxed text-forest/70">
                    {step.quote}
                  </blockquote>
                </div>

                <div className={cn(i % 2 === 1 && "lg:order-1")}>
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-stone-soft">
                    <Image
                      src={step.image}
                      alt={step.alt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 560px"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
