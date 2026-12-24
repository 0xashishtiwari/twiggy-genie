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
              Compatible AI assistants can call Twiggy Genie through MCP.
              Chat apps, voice assistants, everyday apps. The menus and the
              preview come from Genie either way.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-[560px] rounded-[20px] border border-white/15 bg-white/5 p-5 text-left">
            <p className="text-[15px] leading-relaxed text-white">
              “Paneer under ₹300, please.”
            </p>
            <p className="pt-2 text-[14px] leading-relaxed text-white/65">
              Three options in budget. Confirm in Twiggy Genie when you are
              ready.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
