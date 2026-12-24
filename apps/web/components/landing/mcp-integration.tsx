import { Reveal } from "./reveal";

export function McpIntegration() {
  return (
    <section className="bg-white px-3 pb-24 text-neutral-950 sm:px-5 sm:pb-32">
      <Reveal>
        <div className="mx-auto w-full max-w-[1240px] rounded-[32px] bg-neutral-950 px-6 py-14 text-white sm:px-12 sm:py-16">
          <div className="mx-auto max-w-[920px] text-center">
            <p className="text-[14px] font-medium text-[#FFB547]">Via MCP</p>
            <h2 className="whitespace-nowrap pt-3 font-serif text-[clamp(1.4rem,6.5vw,4.25rem)] italic leading-[1.08] tracking-[-0.01em]">
              Any assistant. One Genie.
            </h2>
            <p className="mx-auto max-w-[540px] pt-5 text-[16px] leading-relaxed text-white/65">
              External assistants and Genie call the same commerce backend
              through MCP. You approve the preview, and tracking comes back
              in the same chat.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-[560px] border-t border-white/10 pt-6 text-left">
            <p className="text-[15px] leading-relaxed text-white">
              “Spicy, under ₹300, arrives in 30 minutes, no peanuts. I'm
              vegetarian.”
            </p>
            <p className="pt-2 text-[14px] leading-relaxed text-white/65">
              Three options pass your diet, allergen and budget checks.
              Preview is ready for your approval.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
