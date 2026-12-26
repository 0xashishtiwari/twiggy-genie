import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-neutral-950/10 bg-white">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center gap-8 px-5 py-14 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-neutral-950 text-white">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <span className="font-serif text-3xl italic tracking-tight text-neutral-950">
            Twiggy Genie
          </span>
        </Link>

        <p className="-mt-3 max-w-[420px] text-center text-[13px] leading-relaxed text-neutral-500">
          Food ordering by chat, with your diet and allergens checked on
          every order.
        </p>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2"
        >
          <Link
            href="#how"
            className="text-[13.5px] text-neutral-600 transition hover:text-neutral-950"
          >
            How it works
          </Link>
          <Link
            href="#discover"
            className="text-[13.5px] text-neutral-600 transition hover:text-neutral-950"
          >
            Discover
          </Link>
          <Link
            href="#about"
            className="text-[13.5px] text-neutral-600 transition hover:text-neutral-950"
          >
            About
          </Link>
          <Link
            href="/chat"
            className="text-[13.5px] text-neutral-600 transition hover:text-neutral-950"
          >
            Open Genie
          </Link>
        </nav>

        <p className="text-center text-[12.5px] text-neutral-500">
          © {new Date().getFullYear()} Twiggy Genie · Bengaluru
        </p>
      </div>
    </footer>
  );
}
