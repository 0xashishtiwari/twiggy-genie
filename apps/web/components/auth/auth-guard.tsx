"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";

export function AuthLoadingScreen({ label = "Checking your session" }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-white px-5">
      <span className="flex size-12 animate-pulse items-center justify-center rounded-full bg-neutral-950 text-white">
        <Sparkles className="size-5" aria-hidden />
      </span>
      <p className="flex items-center gap-2 pt-5 text-[14px] text-neutral-500">
        <Loader2 className="size-4 animate-spin text-neutral-950" aria-hidden />
        {label}…
      </p>
    </div>
  );
}

/**
 * Protects authenticated layouts. While /api/auth/me resolves it shows
 * a loading screen; unauthenticated users are redirected to /login with
 * a next parameter so they return to the page they asked for. The
 * backend remains the authority: it verifies the session on every API
 * request, this guard only handles navigation.
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.status === "unauthenticated") {
      const next = pathname && pathname !== "/login" ? pathname : "/chat";
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [auth.status, pathname, router]);

  if (auth.status !== "authenticated") {
    return <AuthLoadingScreen />;
  }

  return <>{children}</>;
}
