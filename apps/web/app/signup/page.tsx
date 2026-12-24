import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { AuthLoadingScreen } from "@/components/auth/auth-guard";

export const metadata: Metadata = {
  title: "Sign up · Twiggy Genie",
  description: "Create your Twiggy Genie account and set your food preferences once.",
};

export default function SignupPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={<AuthLoadingScreen />}>
        <SignupForm />
      </Suspense>
    </AuthPageShell>
  );
}
