import { Sparkle } from "lucide-react";

const ITEMS = [
  "Paneer Butter Masala",
  "Hyderabadi Biryani",
  "Masala Dosa",
  "Rainbow Buddha Bowl",
  "Garlic Naan",
  "Hakka Noodles",
  "Smash Burger",
  "Tiramisu",
];

export function Marquee() {
  return (
    <div
      aria-hidden
      className="overflow-hidden border-y border-neutral-950/10 bg-white py-4"
    >
      <div className="marquee-track items-center hover:[animation-play-state:paused]">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {ITEMS.map((item) => (
              <span key={item} className="flex items-center">
                <span className="whitespace-nowrap px-6 font-serif text-xl italic text-neutral-800 sm:text-2xl">
                  {item}
                </span>
                <Sparkle
                  className="size-4 shrink-0 text-[#0091FF]"
                  aria-hidden
                />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
