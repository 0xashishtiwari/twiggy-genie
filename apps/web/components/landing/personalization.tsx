import { Reveal } from "./reveal";

const RULES = [
  {
    term: "Vegetarian",
    note: "Meat free, first and always, checked on the server",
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
    note: "Blocked when declared. Unknown is never treated as safe",
  },
  {
    term: "Budget",
    note: "A usual limit you set once",
  },
  {
    term: "Big orders",
    note: "Above ₹2,000, Genie asks twice before placing",
  },
];

export function Personalization() {
  return (
    <section id="about" className="bg-white py-24 text-neutral-950 sm:py-32">
      <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8">
        <Reveal className="mx-auto max-w-[560px] text-center">
          <h2 className="font-serif text-5xl italic leading-[1.05] tracking-[-0.01em] sm:text-6xl">
            House rules.
          </h2>
          <p className="pt-5 text-[17px] leading-relaxed text-neutral-600">
            Your diet, allergens, city and budget live in your profile. The
            backend checks every dish against them, whichever assistant you
            order through.
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="mx-auto mt-14 max-w-[860px]">
            {RULES.map((rule) => (
              <div
                key={rule.term}
                className="flex flex-col gap-1 border-b border-neutral-950/10 py-5 first:border-t sm:flex-row sm:items-baseline sm:gap-0 sm:py-6"
              >
                <h3 className="shrink-0 font-serif text-[24px] italic leading-tight sm:w-[320px] sm:whitespace-nowrap sm:text-[28px]">
                  {rule.term}
                </h3>
                <span
                  aria-hidden
                  className="mx-5 hidden flex-1 -translate-y-1 border-b-2 border-dotted border-neutral-950/35 sm:block"
                />
                <p className="text-[15px] leading-relaxed text-neutral-600 sm:max-w-[320px] sm:text-right sm:text-[16px]">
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
