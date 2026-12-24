import Image from "next/image";
import { Reveal } from "./reveal";

const MAIN_IMAGE =
  "https://images.unsplash.com/photo-1540189549336-e6e99c629fe0?auto=format&fit=crop&w=1400&q=80";

const PREFERENCES = [
  {
    title: "Vegetarian",
    copy: "Every suggestion starts meat free when that is how you eat.",
  },
  {
    title: "Jain",
    copy: "Counted separately, with root vegetables, onion and garlic left out.",
  },
  {
    title: "Eggetarian and non-vegetarian",
    copy: "Eggs counted on their own, meat labelled clearly. No guessing.",
  },
  {
    title: "Allergens",
    copy: "Peanut, gluten, dairy and shellfish flags show before an item reaches your cart.",
  },
  {
    title: "Budget",
    copy: "Set a usual budget once. Shortlists stay inside it unless you ask otherwise.",
  },
];

export function Personalization() {
  return (
    <section id="about" className="bg-ivory py-24 text-forest sm:py-32">
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-14 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
        <Reveal className="lg:col-span-5">
          <h2 className="max-w-[440px] text-4xl font-medium leading-[1.08] tracking-[-0.02em] sm:text-5xl">
            It remembers how you eat.
          </h2>
          <p className="max-w-[440px] pt-5 text-[17px] leading-relaxed text-forest/65">
            Genie saves the preferences that matter to you, so suggestions fit
            your table from the first chat.
          </p>

          <div className="mt-10 border-t border-stone-soft">
            {PREFERENCES.map((pref) => (
              <div
                key={pref.title}
                className="grid gap-1 border-b border-stone-soft py-4 sm:grid-cols-[190px_1fr] sm:gap-5"
              >
                <h3 className="text-[15px] font-semibold">{pref.title}</h3>
                <p className="max-w-[380px] text-[14px] leading-relaxed text-forest/60">
                  {pref.copy}
                </p>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.1} className="lg:col-span-7">
          <div className="relative mx-auto aspect-[4/3] max-w-[640px] overflow-hidden rounded-[28px] bg-stone-soft lg:aspect-[5/4]">
            <Image
              src={MAIN_IMAGE}
              alt="A colorful, nourishing bowl of fresh vegetables and grains"
              fill
              sizes="(max-width: 1024px) 100vw, 640px"
              className="object-cover"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
