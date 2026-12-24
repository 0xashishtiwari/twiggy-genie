import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { LoginForm } from "@/components/auth/login-form";
import { AuthLoadingScreen } from "@/components/auth/auth-guard";

export const metadata: Metadata = {
  title: "Log in · Twiggy Genie",
  description: "Log in to Twiggy Genie and order through any AI assistant.",
};

export default function LoginPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={<AuthLoadingScreen />}>
        <LoginForm />
      </Suspense>
    </AuthPageShell>
  );
}
