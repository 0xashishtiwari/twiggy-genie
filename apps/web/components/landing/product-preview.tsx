import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ShoppingBag, Sparkles, Star } from "lucide-react";
import { Reveal } from "./reveal";
import { VegDot } from "@/components/ui/badge";

const DISHES = [
  {
    name: "Paneer Butter Masala",
    meta: "Spice Route · North Indian",
    price: "₹279",
    rating: "4.8",
    vegetarian: true,
    image:
      "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Rainbow Buddha Bowl",
    meta: "Green Bowl · Healthy",
    price: "₹299",
    rating: "4.7",
    vegetarian: true,
    image:
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Tiramisu Cup",
    meta: "Nonna's Kitchen · Dessert",
    price: "₹199",
    rating: "4.8",
    vegetarian: true,
    image:
      "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=300&q=80",
  },
];

const POINTS = [
  {
    title: "Say it your way",
    copy: "Name a dish, a budget or a mood. Genie reads plain language, so there are no filter forms to fill in.",
  },
  {
    title: "Menus checked first",
    copy: "Prices, ratings, delivery times and allergen flags are checked on the restaurant menu before you read them.",
  },
  {
    title: "You confirm",
    copy: "Genie fills your cart. The order goes through only after you review the preview and confirm it yourself.",
  },
];

export function ProductPreview() {
  return (
    <section
      id="discover"
      className="border-y border-stone-soft bg-white py-24 text-forest sm:py-32"
    >
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          <h2 className="max-w-[480px] text-4xl font-medium leading-[1.08] tracking-[-0.02em] sm:text-5xl">
            Tell Genie. It does the searching.
          </h2>
          <p className="max-w-[460px] pt-5 text-[17px] leading-relaxed text-forest/65">
            Skip the scrolling. Say what you feel like eating and Genie returns
            a short list with prices, ratings and delivery times attached.
          </p>

          <div className="mt-10 border-t border-stone-soft">
            {POINTS.map((point) => (
              <div
                key={point.title}
                className="grid gap-1 border-b border-stone-soft py-5 sm:grid-cols-[150px_1fr] sm:gap-6"
              >
                <h3 className="text-[15px] font-semibold">{point.title}</h3>
                <p className="max-w-[420px] text-[14.5px] leading-relaxed text-forest/60">
                  {point.copy}
                </p>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="mx-auto w-full max-w-[520px] rounded-[24px] border border-stone-soft bg-ivory p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-forest text-ivory">
                <Sparkles className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-[15px] font-semibold">Genie</p>
                <p className="truncate text-[12px] text-forest/55">
                  Menus, prices and ratings, checked for you
                </p>
              </div>
              <span className="ml-auto shrink-0 rounded-full border border-stone-soft bg-white px-3 py-1.5 text-[11.5px] font-medium text-forest">
                Under ₹300
              </span>
            </div>

            <div className="flex justify-end pt-5">
              <p className="max-w-[80%] rounded-[20px] rounded-br-md bg-forest px-4 py-3 text-[14px] leading-snug text-ivory">
                Find something delicious under ₹300.
              </p>
            </div>

            <div className="pt-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] text-forest/60">
                <Check className="size-3.5 text-sage-dark" />
                Searching restaurants · Checking menu
              </span>
              <p className="pt-3 text-[14.5px] leading-relaxed text-forest/80">
                Three options under ₹300. Start with paneer butter masala,
                rated 4.8.
              </p>
            </div>

            <ul className="space-y-2.5 pt-4">
              {DISHES.map((dish) => (
                <li
                  key={dish.name}
                  className="flex items-center gap-3.5 rounded-[18px] border border-stone-soft bg-white p-3"
                >
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-[14px]">
                    <Image
                      src={dish.image}
                      alt={dish.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[14.5px] font-medium">
                        {dish.name}
                      </p>
                      <VegDot vegetarian={dish.vegetarian} />
                    </div>
                    <p className="flex flex-wrap items-center gap-x-2.5 pt-1 text-[12px] text-forest/55">
                      <span>{dish.meta}</span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="size-3 fill-forest text-forest" />
                        {dish.rating}
                      </span>
                    </p>
                  </div>
                  <span className="shrink-0 text-[14.5px] font-semibold">
                    {dish.price}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex items-center justify-between border-t border-stone-soft pt-4 text-[13px]">
              <span className="inline-flex items-center gap-2 text-forest/65">
                <ShoppingBag className="size-4 text-sage-dark" aria-hidden />
                In your cart: Paneer Butter Masala × 1
              </span>
              <span className="font-semibold">₹279</span>
            </div>

            <Link
              href="/app"
              className="group mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 text-[14px] font-medium text-ivory transition hover:bg-forest/90 active:scale-[0.98]"
            >
              Try the live preview
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
