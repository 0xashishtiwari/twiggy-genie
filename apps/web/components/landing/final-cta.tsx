import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./reveal";

const LANDSCAPE =
  "https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=2000&q=80";

export function FinalCta() {
  return (
    <section className="bg-ivory px-3 pb-24 sm:px-5 sm:pb-32">
      <Reveal className="mx-auto w-full max-w-[1100px]">
        <div className="rounded-[28px] border border-forest/25 p-2 sm:p-3">
          <div className="overflow-hidden rounded-[22px] border border-forest/15 bg-white">
            <div className="relative h-[240px] bg-stone-soft sm:h-[320px]">
              <Image
                src={LANDSCAPE}
                alt="Golden evening light over a quiet countryside road"
                fill
                sizes="(max-width: 1100px) 100vw, 1100px"
                className="object-cover"
              />
            </div>

            <div className="px-6 py-12 text-center text-forest sm:px-12 sm:py-16">
              <h2 className="mx-auto max-w-[620px] text-[32px] font-medium leading-[1.12] tracking-[-0.01em] sm:text-[44px]">
                Your next favourite meal is one conversation away.
              </h2>
              <p className="mx-auto max-w-[440px] pt-4 text-[15.5px] leading-relaxed text-forest/60">
                Say what you are craving. Genie searches menus, builds the
                preview, and waits for you to confirm.
              </p>
              <div className="pt-8">
                <Link
                  href="/app"
                  className="group inline-flex h-12 items-center gap-2 rounded-full bg-forest px-6 text-[15px] font-medium text-ivory transition hover:bg-forest/90 active:scale-[0.98]"
                >
                  Start ordering
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
              <p className="pt-8 text-[12px] text-forest/45">
                Twiggy Genie · Bengaluru · Served daily
              </p>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
