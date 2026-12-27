import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "./reveal";
import { StepImage } from "./step-image";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    index: "01",
    title: "Tell us what you crave.",
    copy: "A dish, a cuisine, a budget, an ETA or just a mood. Put your diet, allergens and constraints in the same sentence. Genie handles the searching, and asks a question when something is unclear instead of guessing.",
    example:
      "“Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.”",
    image:
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1400&q=80",
    alt: "Friends cooking together in a warm kitchen",
  },
  {
    index: "02",
    title: "Discover something you love.",
    copy: "Genie checks ratings, delivery times and allergen flags against your profile, then returns a short list you can actually choose from. Dishes with your allergens never reach the shortlist.",
    example:
      "“Something rated 4.8 or higher, here in 30 minutes, no peanuts.”",
    image:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=80",
    alt: "A calm, welcoming restaurant interior",
  },
  {
    index: "03",
    title: "Review, confirm and enjoy.",
    copy: "Your picks go into an order preview with the full total, calculated by the commerce backend. The preview creates a one-time confirmation ID, and nothing is placed until you confirm with it.",
    example:
      "“Preview is ₹566 including delivery. Confirm to place it, or tell me what to change.”",
    image:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1400&q=80",
    alt: "A plated dinner course in soft evening light",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="bg-surface py-24 text-foreground sm:py-32">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6 pb-14">
            <h2 className="font-serif text-5xl italic leading-[1.02] tracking-[-0.01em] sm:text-6xl">
              Say it. Genie finds it.
            </h2>
            <p className="max-w-[360px] text-[16px] leading-relaxed text-muted-foreground">
              One sentence in, a checked shortlist out. Your diet, allergens
              and budget get checked before anything reaches you.
            </p>
          </div>
        </Reveal>

        <div>
          {STEPS.map((step, i) => (
            <Reveal key={step.index} delay={0.04}>
              <article
                className={cn(
                  "group grid items-center gap-8 border-t border-primary/10 py-12 sm:py-14 lg:grid-cols-12 lg:gap-12",
                  i === STEPS.length - 1 && "border-b",
                )}
              >
                <div
                  className={cn("lg:col-span-5", i % 2 === 1 && "lg:order-2")}
                >
                  <div className="flex items-center justify-between gap-4">
                    <p className="font-mono text-[13px] tracking-[0.2em] text-foreground-faint">
                      {step.index}
                    </p>
                    <Link
                      href="/chat"
                      aria-label={`Try step ${step.index}: ${step.title}`}
                      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    >
                      <ArrowUpRight className="size-5" />
                    </Link>
                  </div>
                  <h3 className="pt-5 font-serif text-4xl italic leading-[1.05] sm:text-5xl">
                    {step.title}
                  </h3>
                  <p className="max-w-[440px] pt-4 text-[16px] leading-relaxed text-muted-foreground">
                    {step.copy}
                  </p>
                  <p className="mt-6 max-w-[440px] border-l-2 border-accent pl-4 text-[15px] leading-relaxed text-foreground-secondary">
                    {step.example}
                  </p>
                </div>

                <div
                  className={cn("lg:col-span-7", i % 2 === 1 && "lg:order-1")}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[28px] bg-border">
                    <StepImage src={step.image} alt={step.alt} />
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
