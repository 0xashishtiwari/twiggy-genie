import { Reveal } from "./reveal";

export function McpIntegration() {
  return (
    <section className="bg-surface px-3 pb-24 text-foreground sm:px-5 sm:pb-32">
      <Reveal>
        <div className="mx-auto w-full max-w-[1240px] rounded-[32px] bg-primary px-6 py-14 text-primary-foreground sm:px-12 sm:py-16">
          <div className="mx-auto max-w-[920px] text-center">
            <p className="text-[14px] font-medium text-accent">
              For other assistants
            </p>
            <h2 className="pt-3 font-serif text-[clamp(1.9rem,5.5vw,4.25rem)] italic leading-[1.08] tracking-[-0.01em]">
              Same backend, any assistant.
            </h2>
            <p className="mx-auto max-w-[540px] pt-5 text-[16px] leading-relaxed text-primary-foreground/65">
              Other MCP-compatible assistants call the same ordering backend
              Genie uses. The preview still needs your approval before an
              order is placed, and tracking comes back in the same chat.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-[560px] border-t border-border/10 pt-6 text-left">
            <p className="text-[15px] leading-relaxed text-primary-foreground">
              “Spicy, under ₹300, arrives in 30 minutes, no peanuts. I'm
              vegetarian.”
            </p>
            <p className="pt-2 text-[14px] leading-relaxed text-primary-foreground/65">
              Three options pass your diet, allergen and budget checks. Preview
              is ready for your approval.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
