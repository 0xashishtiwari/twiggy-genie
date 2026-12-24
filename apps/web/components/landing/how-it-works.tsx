import { Reveal } from "./reveal";
import { StepImage } from "./step-image";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    numeral: "I",
    title: "Tell us what you crave.",
    copy: "A dish, a cuisine, a budget or just a mood. Type it the way you would say it to a friend. Genie handles the searching.",
    example: "“Paneer dishes under ₹300, nothing too spicy.”",
    image:
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1400&q=80",
    alt: "Friends cooking together in a warm kitchen",
  },
  {
    numeral: "II",
    title: "Discover something you love.",
    copy: "Genie checks ratings, delivery times and allergen flags, then returns a short list you can actually choose from.",
    example: "“Rated 4.8, arrives in about 30 minutes, and no peanuts.”",
    image:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=80",
    alt: "A calm, welcoming restaurant interior",
  },
  {
    numeral: "III",
    title: "Review, confirm and enjoy.",
    copy: "Your picks go into an order preview with the full total. Nothing is placed until you confirm it.",
    example: "“The preview shows ₹566 all in. Your call, always.”",
    image:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1400&q=80",
    alt: "A plated dinner course in soft evening light",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="bg-ivory py-24 text-forest sm:py-32">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8">
        <Reveal className="mx-auto max-w-[640px] text-center">
          <h2 className="text-4xl font-medium leading-[1.08] tracking-[-0.02em] sm:text-5xl">
            From craving to confirmation.
          </h2>
          <p className="pt-5 text-[17px] leading-relaxed text-forest/60">
            Three steps, in order. You talk, Genie searches, you confirm.
          </p>
        </Reveal>

        <div className="pt-10">
          {STEPS.map((step, i) => (
            <Reveal key={step.numeral} delay={0.05}>
              <div className="grid items-center gap-10 border-t border-stone-soft py-14 sm:py-20 lg:grid-cols-12 lg:gap-14">
                <div className={cn("lg:col-span-5", i % 2 === 1 && "lg:order-2")}>
                  <p className="text-[15px] font-medium tracking-[0.3em] text-sage-dark">
                    {step.numeral}
                  </p>
                  <h3 className="pt-4 text-[32px] font-medium leading-[1.12] tracking-[-0.01em] sm:text-[42px]">
                    {step.title}
                  </h3>
                  <p className="max-w-[440px] pt-4 text-[16.5px] leading-relaxed text-forest/65">
                    {step.copy}
                  </p>
                  <span aria-hidden className="mt-8 block h-px w-12 bg-sage" />
                  <p className="max-w-[440px] pt-5 text-[15px] leading-relaxed text-forest/70">
                    {step.example}
                  </p>
                </div>

                <div className={cn("lg:col-span-7", i % 2 === 1 && "lg:order-1")}>
                  <div className="relative mx-auto aspect-[16/10] w-full max-w-[680px] overflow-hidden rounded-b-[28px] rounded-t-[999px] bg-stone-soft">
                    <StepImage src={step.image} alt={step.alt} />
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
