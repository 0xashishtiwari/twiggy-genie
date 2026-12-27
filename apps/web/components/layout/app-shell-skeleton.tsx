import { Plus, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { GenieLogo } from "@/components/ui/genie-logo";

const NAV_PLACEHOLDER_WIDTHS = ["w-14", "w-24", "w-20"] as const;
const RECENT_CHAT_ROWS = [0, 1, 2] as const;
const CART_ITEM_ROWS = [0, 1] as const;

/**
 * Instant app-shell skeleton shown while the auth session resolves.
 * Purely presentational: it mirrors the DashboardShell geometry
 * (272px sidebar from lg, 352px cart from xl, flexible chat column)
 * with soft neutral pulses so real content hydrates with no flash and
 * no artificial delay. Decorative columns are hidden from AT; the
 * sr-only status announces the loading state instead.
 */
export function AppShellSkeleton({ className }: { className?: string }) {
  return (
    <div role="status" className={cn("h-full w-full", className)}>
      <span className="sr-only">Loading Twiggy Genie…</span>
      <div
        aria-hidden="true"
        className="flex h-full w-full overflow-hidden bg-surface text-foreground"
      >
        {/* Left sidebar */}
        <aside className="hidden w-[272px] shrink-0 flex-col bg-subtle border-r border-border lg:flex">
          {/* Brand header */}
          <div className="px-5 pt-6">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lift">
                <GenieLogo className="size-5" />
              </span>
              <div className="leading-tight">
                <p className="font-serif text-[19px] font-semibold tracking-tight text-foreground">
                  Twiggy<span className="italic text-primary">Genie</span>
                </p>
                <p className="text-[11px] text-foreground-muted">AI food assistant</p>
              </div>
            </div>
          </div>

          {/* New Chat skeleton button */}
          <div className="px-5 pt-7">
            <div className="flex h-11 w-full animate-pulse items-center justify-center gap-2 rounded-full bg-border/70 text-[14px] font-bold text-foreground-muted">
              <Plus className="size-4.5" aria-hidden />
              New Chat
            </div>
          </div>

          {/* Nav item placeholders */}
          <div className="space-y-1 px-4 pt-6">
            {NAV_PLACEHOLDER_WIDTHS.map((width) => (
              <div
                key={width}
                className="flex animate-pulse items-center gap-3 rounded-full px-3.5 py-2.5"
              >
                <span className="size-[18px] shrink-0 rounded-md bg-border/70" />
                <span className={cn("h-3.5 rounded-full bg-border/60", width)} />
              </div>
            ))}
          </div>

          {/* Recent chat skeleton rows */}
          <div className="mt-7 min-h-0 flex-1 px-4">
            <p className="px-2 pb-2.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-foreground-muted">
              Recent chats
            </p>
            <div className="space-y-1">
              {RECENT_CHAT_ROWS.map((row) => (
                <div
                  key={row}
                  className="animate-pulse bg-border/70 rounded-lg px-3.5 py-2.5"
                >
                  <div className="h-3.5 w-3/4 rounded-full bg-muted" />
                  <div className="mt-1.5 h-3 w-1/2 rounded-full bg-muted" />
                </div>
              ))}
            </div>
          </div>

          {/* User footer placeholder */}
          <div className="flex items-center gap-3 border-t border-border p-4">
            <span className="size-10 shrink-0 animate-pulse rounded-full bg-border/60" />
            <span className="min-w-0 flex-1 space-y-1.5">
              <span className="block h-3.5 w-24 animate-pulse rounded-full bg-border/60" />
              <span className="block h-3 w-32 animate-pulse rounded-full bg-muted" />
            </span>
          </div>
        </aside>

        {/* Center chat area */}
        <main className="flex min-w-0 flex-1 flex-col bg-surface">
          {/* Mobile top bar placeholder (real shell hides it from lg) */}
          <div className="flex items-center gap-3 border-b border-border px-4 py-3 lg:hidden">
            <span className="size-10 shrink-0 animate-pulse rounded-full bg-muted" />
            <span className="h-4 w-28 animate-pulse rounded-full bg-border/60" />
            <span className="ml-auto size-10 shrink-0 animate-pulse rounded-full bg-muted" />
          </div>

          <div className="min-h-0 flex-1 overflow-hidden">
            <div className="mx-auto flex h-full w-full max-w-[880px] flex-col gap-8 px-4 pt-6 sm:px-6 sm:pt-8">
              {/* Assistant message skeleton (left-aligned) */}
              <div className="flex gap-3 sm:gap-3.5">
                <span className="size-9 shrink-0 animate-pulse rounded-full bg-border/60 sm:size-10" />
                <div className="min-w-0 flex-1 space-y-2.5 pt-1">
                  <span className="block h-3.5 w-20 animate-pulse rounded-full bg-border/60" />
                  <span className="block h-4 w-3/4 max-w-[480px] animate-pulse rounded-full bg-muted" />
                  <span className="block h-4 w-1/2 max-w-[320px] animate-pulse rounded-full bg-muted" />
                </div>
              </div>

              {/* User message skeleton (right-aligned) */}
              <div className="flex justify-end">
                <div className="h-14 w-56 max-w-[72%] animate-pulse rounded-2xl rounded-br-md bg-border/60" />
              </div>
            </div>
          </div>

          {/* Composer skeleton bar */}
          <div className="shrink-0 border-t border-border bg-surface px-4 pb-4 pt-3 sm:px-6 sm:pb-5">
            <div className="mx-auto w-full max-w-[880px]">
              <div className="flex h-14 animate-pulse items-center justify-between gap-2 rounded-2xl border border-border bg-muted px-4">
                <span className="h-3.5 w-44 max-w-[60%] rounded-full bg-border/60" />
                <span className="size-9 shrink-0 rounded-full bg-border/70" />
              </div>
            </div>
          </div>
        </main>

        {/* Right cart panel */}
        <aside className="hidden w-[352px] shrink-0 flex-col bg-subtle border-l border-border xl:flex">
          <div className="flex items-center justify-between px-5 pt-6">
            <div>
              <h2 className="text-[19px] font-extrabold tracking-tight text-foreground">
                Your cart
              </h2>
              <span className="mt-2 block h-3 w-24 animate-pulse rounded-full bg-border/60" />
            </div>
            <span className="flex size-11 shrink-0 animate-pulse items-center justify-center rounded-2xl bg-border/60 text-foreground-faint">
              <ShoppingBag className="size-5" aria-hidden />
            </span>
          </div>

          {/* Compact item row skeletons */}
          <div className="space-y-2.5 px-5 pt-5">
            {CART_ITEM_ROWS.map((row) => (
              <div
                key={row}
                className="flex animate-pulse gap-3 bg-border/70 rounded-lg p-3"
              >
                <span className="size-14 shrink-0 rounded-lg bg-muted" />
                <span className="min-w-0 flex-1 space-y-2 pt-0.5">
                  <span className="block h-3.5 w-3/4 rounded-full bg-muted" />
                  <span className="block h-3 w-1/2 rounded-full bg-muted" />
                  <span className="block h-3 w-16 rounded-full bg-muted" />
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
