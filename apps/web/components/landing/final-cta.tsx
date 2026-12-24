import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./reveal";

const LANDSCAPE =
  "https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=1600&q=80";

export function FinalCta() {
  return (
    <section className="bg-ivory px-3 pb-24 sm:px-5 sm:pb-32">
      <Reveal className="mx-auto w-full max-w-[1240px]">
        <div className="grid overflow-hidden rounded-[28px] border border-stone-soft bg-forest lg:grid-cols-2">
          <div className="relative min-h-[300px] bg-stone-soft lg:min-h-[480px]">
            <Image
              src={LANDSCAPE}
              alt="Golden evening light over a quiet countryside road"
              fill
              sizes="(max-width: 1024px) 100vw, 620px"
              className="object-cover"
            />
          </div>

          <div className="flex flex-col justify-center p-8 text-ivory sm:p-12 lg:p-14">
            <h2 className="text-[32px] font-medium leading-[1.12] tracking-[-0.01em] sm:text-[42px]">
              Your next favourite meal is one conversation away.
            </h2>
            <p className="max-w-[420px] pt-4 text-[15.5px] leading-relaxed text-ivory/65">
              Say what you are craving. Genie searches menus, builds the
              preview, and waits for you to confirm.
            </p>
            <div className="pt-8">
              <Link
                href="/app"
                className="group inline-flex h-12 items-center gap-2 rounded-full bg-ivory px-6 text-[15px] font-semibold text-forest transition hover:bg-white active:scale-[0.98]"
              >
                Start ordering
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <p className="pt-4 text-[12.5px] text-ivory/50">
                Free to try. Orders go through only when you confirm.
              </p>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
