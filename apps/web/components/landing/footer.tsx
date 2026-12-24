import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-stone-soft bg-ivory">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center gap-6 px-5 py-12 sm:px-8 md:flex-row md:justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-[11px] bg-forest text-ivory">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-forest">
            Twiggy Genie
          </span>
        </Link>

        <nav aria-label="Footer" className="flex items-center gap-7">
          <Link href="#how" className="text-[13.5px] text-forest/60 transition hover:text-forest">
            How it works
          </Link>
          <Link href="#discover" className="text-[13.5px] text-forest/60 transition hover:text-forest">
            Discover
          </Link>
          <Link href="#about" className="text-[13.5px] text-forest/60 transition hover:text-forest">
            About
          </Link>
          <Link href="/app" className="text-[13.5px] text-forest/60 transition hover:text-forest">
            Open Genie
          </Link>
        </nav>

        <p className="text-center text-[12.5px] text-forest/45 md:text-right">
          © 2026 Twiggy Genie
        </p>
      </div>
    </footer>
  );
}
