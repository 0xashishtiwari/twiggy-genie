import { Reveal } from "./reveal";

export function McpIntegration() {
  return (
    <section className="bg-white px-3 pb-24 text-neutral-950 sm:px-5 sm:pb-32">
      <Reveal>
        <div className="mx-auto w-full max-w-[1240px] rounded-[32px] bg-neutral-950 px-6 py-16 text-white sm:px-12 sm:py-20">
          <div className="mx-auto max-w-[680px] text-center">
            <p className="text-[14px] font-medium text-[#FFB547]">Via MCP</p>
            <h2 className="pt-3 font-serif text-4xl italic leading-[1.08] tracking-[-0.01em] sm:text-6xl">
              Any assistant. Same Genie.
            </h2>
            <p className="mx-auto max-w-[540px] pt-5 text-[16px] leading-relaxed text-white/65">
              External assistants and Genie use the same MCP tools over one
              commerce backend. You approve the preview, the order is placed
              with its confirmation ID, and tracking comes back in the same
              conversation.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-[560px] rounded-[20px] border border-white/15 bg-white/5 p-5 text-left">
            <p className="text-[15px] leading-relaxed text-white">
              “Spicy, under ₹300, arrives in 30 minutes, no peanuts. I'm
              vegetarian.”
            </p>
            <p className="pt-2 text-[14px] leading-relaxed text-white/65">
              Three options pass your diet, allergen and budget checks.
              Preview is ready for your approval.
            </p>
            <div className="flex items-center gap-1.5 pt-3" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="size-1.5 animate-bounce rounded-full bg-white/60"
                  style={{ animationDelay: `${i * 0.18}s` }}
                />
              ))}
            </div>
          </div>

          <p className="mx-auto mt-6 max-w-[640px] text-center font-mono text-[11px] leading-relaxed tracking-wide text-white/40">
            search_restaurants · get_menu · add_to_cart · view_cart ·
            preview_order · place_order · track_order · cancel_order
          </p>
        </div>
      </Reveal>
    </section>
  );
}
