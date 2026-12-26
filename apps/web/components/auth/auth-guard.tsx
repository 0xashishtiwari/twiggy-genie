"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/store/auth-context";
import { AppLoader } from "@/components/ui/app-loader";

export function AuthLoadingScreen({
  label = "Welcome back",
}: {
  label?: string;
}) {
  // Fixed overlay: this screen renders inside the auth page shell's
  // centered column, which would otherwise squeeze the loader into a
  // narrow strip instead of covering the viewport.
  return (
    <div className="fixed inset-0 z-[100]">
      <AppLoader label={label} tone="ivory" className="h-full" />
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
