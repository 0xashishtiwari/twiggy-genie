"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { loginSchema, type LoginValues } from "@/lib/auth-schemas";
import { getApiErrorMessage } from "@/lib/api/auth";
import { useAuth } from "@/lib/store/auth-context";
import { PasswordField, TextField } from "./auth-field";
import { AuthLoadingScreen } from "./auth-guard";

function safeNext(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/chat";
}

export function LoginForm() {
  const auth = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const reduceMotion = useReducedMotion();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // Already signed in (for example via a valid session cookie):
  // go straight to the app instead of showing the form.
  useEffect(() => {
    if (auth.status === "authenticated") {
      router.replace(next);
    }
  }, [auth.status, next, router]);

  if (auth.status === "loading" || auth.status === "authenticated") {
    return <AuthLoadingScreen label={auth.status === "authenticated" ? "Taking you to Genie" : "Checking your session"} />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await auth.login(values);
      router.replace(next);
    } catch (error) {
      setFormError(getApiErrorMessage(error));
    }
  });

  return (
    <div className="w-full max-w-[420px]">
      <motion.h1
        initial={reduceMotion ? undefined : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="font-serif text-5xl italic leading-[1.05] tracking-[-0.01em] text-neutral-950"
      >
        Welcome back.
      </motion.h1>
      <motion.p
        initial={reduceMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="pt-4 text-[16px] leading-relaxed text-neutral-600"
      >
        Log in to order through any AI assistant, or right here with Genie.
      </motion.p>

      <motion.form
        onSubmit={onSubmit}
        noValidate
        initial={reduceMotion ? undefined : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="pt-9"
      >
        <div className="space-y-5">
          <TextField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />
          <PasswordField
            id="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Your password"
            error={errors.password?.message}
            {...register("password")}
          />
        </div>

        {formError ? (
          <motion.p
            key={formError}
            role="alert"
            initial={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 rounded-2xl bg-[#fdf0ef] px-4 py-3 text-[13.5px] leading-relaxed text-[#b3261e]"
          >
            {formError}
          </motion.p>
        ) : null}

        <motion.button
          type="submit"
          whileTap={reduceMotion ? undefined : { scale: 0.98 }}
          disabled={auth.isLoggingIn}
          className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-neutral-950 text-[15px] font-medium text-white transition hover:bg-neutral-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {auth.isLoggingIn ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Logging in…
            </>
          ) : (
            "Log in"
          )}
        </motion.button>
      </motion.form>

      <p className="pt-7 text-center text-[14px] text-neutral-600">
        New to Twiggy Genie?{" "}
        <Link
          href="/signup"
          className="font-medium text-neutral-950 underline decoration-neutral-300 underline-offset-4 transition hover:decoration-neutral-950"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
