import { Reveal } from "./reveal";

export function McpIntegration() {
  return (
    <section className="bg-ivory px-3 pb-24 text-forest sm:px-5 sm:pb-32">
      <Reveal>
        <div className="mx-auto w-full max-w-[1240px] rounded-[28px] bg-forest px-6 py-16 text-ivory sm:px-12 sm:py-20">
          <div className="mx-auto max-w-[680px] text-center">
            <p className="text-[14px] font-medium text-sage">Via MCP</p>
            <h2 className="pt-3 text-3xl font-medium leading-[1.12] tracking-[-0.01em] sm:text-[44px]">
              Ask your assistant for dinner. Genie handles the order.
            </h2>
            <p className="mx-auto max-w-[540px] pt-5 text-[16px] leading-relaxed text-ivory/65">
              Compatible AI assistants can call Twiggy Genie through MCP.
              Chat apps, voice assistants, everyday apps. The menus and the
              preview come from Genie either way.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-[560px] rounded-[20px] border border-ivory/15 bg-ivory/5 p-5 text-left">
            <p className="text-[15px] leading-relaxed text-ivory">
              “Paneer under ₹300, please.”
            </p>
            <p className="pt-2 text-[14px] leading-relaxed text-ivory/65">
              Three options in budget. Confirm in Twiggy Genie when you are
              ready.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
