import { Sparkles } from "lucide-react";
import { Reveal } from "./reveal";

export function McpIntegration() {
  return (
    <section className="bg-ivory px-3 pb-24 text-forest sm:px-5 sm:pb-32">
      <Reveal>
        <div className="mx-auto grid w-full max-w-[1240px] items-center gap-12 rounded-[28px] bg-forest px-6 py-14 text-ivory sm:px-12 sm:py-16 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="text-[14px] font-medium text-sage">Via MCP</p>
            <h2 className="pt-3 text-4xl font-medium leading-[1.08] tracking-[-0.02em] sm:text-[44px]">
              Order from the assistants you already use.
            </h2>
            <p className="max-w-[460px] pt-5 text-[16.5px] leading-relaxed text-ivory/65">
              Compatible AI assistants can call Twiggy Genie through MCP. You
              ask for dinner in chat, Genie returns restaurants, menus and
              prices, and the order preview still waits for your confirmation.
            </p>
            <p className="pt-6 text-[14px] text-ivory/50">
              Chat apps · Voice assistants · Everyday apps
            </p>
          </div>

          <div className="rounded-[24px] bg-white p-5 text-forest shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-forest text-ivory">
                <Sparkles className="size-4" aria-hidden />
              </span>
              <p className="text-[14.5px] font-semibold">Twiggy Genie</p>
              <span className="ml-auto rounded-full bg-ivory px-3 py-1.5 text-[11.5px] font-medium text-forest/70">
                In your assistant
              </span>
            </div>

            <div className="flex justify-end pt-4">
              <p className="max-w-[80%] rounded-[18px] rounded-br-md bg-forest px-3.5 py-2.5 text-[13.5px] leading-snug text-ivory">
                Paneer under ₹300, please.
              </p>
            </div>
            <p className="max-w-[92%] pt-3 text-[13.5px] leading-relaxed text-forest/70">
              Three options in budget. Paneer butter masala is rated 4.8.
            </p>

            <div className="mt-4 flex items-baseline justify-between border-t border-stone-soft pt-4 text-[13px]">
              <span className="text-forest/60">
                Cart preview · Paneer Butter Masala × 1
              </span>
              <span className="font-semibold">₹279</span>
            </div>
            <p className="pt-2 text-[12px] text-forest/50">
              Confirm in Twiggy Genie to place the order.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
