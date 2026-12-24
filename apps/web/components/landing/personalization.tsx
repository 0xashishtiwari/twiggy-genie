import { Reveal } from "./reveal";

const RULES = [
  {
    term: "Vegetarian",
    note: "Meat free, first and always",
  },
  {
    term: "Jain",
    note: "No root vegetables, onion or garlic",
  },
  {
    term: "Eggetarian, non-veg",
    note: "Eggs and meat labelled separately",
  },
  {
    term: "Allergens",
    note: "Peanut, gluten, dairy, shellfish flagged early",
  },
  {
    term: "Budget",
    note: "A usual limit you set once",
  },
];

export function Personalization() {
  return (
    <section id="about" className="bg-ivory py-24 text-forest sm:py-32">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8">
        <Reveal className="mx-auto max-w-[560px] text-center">
          <h2 className="text-4xl font-medium leading-[1.08] tracking-[-0.02em] sm:text-5xl">
            House rules.
          </h2>
          <p className="pt-5 text-[17px] leading-relaxed text-forest/65">
            Preferences you set once. Genie applies them to every shortlist,
            before you even ask.
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="mx-auto mt-14 max-w-[860px]">
            {RULES.map((rule) => (
              <div
                key={rule.term}
                className="flex flex-col gap-1 border-b border-stone-soft py-5 first:border-t sm:flex-row sm:items-baseline sm:gap-0 sm:py-6"
              >
                <h3 className="shrink-0 text-[18px] font-medium sm:w-[220px] sm:text-[20px]">
                  {rule.term}
                </h3>
                <span
                  aria-hidden
                  className="mx-5 hidden flex-1 -translate-y-1 border-b-2 border-dotted border-forest/35 sm:block"
                />
                <p className="text-[15px] leading-relaxed text-forest/60 sm:max-w-[320px] sm:text-right sm:text-[16px]">
                  {rule.note}
                </p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
