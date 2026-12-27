import Link from "next/link";
import { GenieLogo } from "@/components/ui/genie-logo";

export function Footer() {
  return (
    <footer className="border-t border-primary/10 bg-surface">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center gap-8 px-5 py-14 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <GenieLogo className="size-4" />
          </span>
          <span className="font-serif text-3xl italic tracking-tight text-foreground">
            Twiggy Genie
          </span>
        </Link>

        <p className="-mt-3 max-w-[420px] text-center text-[13px] leading-relaxed text-foreground-muted">
          Food ordering by chat, with your diet and allergens checked on
          every order.
        </p>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2"
        >
          <Link
            href="#how"
            className="text-[13.5px] text-muted-foreground transition hover:text-foreground"
          >
            How it works
          </Link>
          <Link
            href="#discover"
            className="text-[13.5px] text-muted-foreground transition hover:text-foreground"
          >
            Discover
          </Link>
          <Link
            href="#about"
            className="text-[13.5px] text-muted-foreground transition hover:text-foreground"
          >
            About
          </Link>
          <Link
            href="/chat"
            className="text-[13.5px] text-muted-foreground transition hover:text-foreground"
          >
            Open Genie
          </Link>
        </nav>

        <p className="text-center text-[12.5px] text-foreground-muted">
          © {new Date().getFullYear()} Twiggy Genie · Bengaluru
        </p>
      </div>
    </footer>
  );
}
