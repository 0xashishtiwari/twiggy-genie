"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { signupSchema, type SignupValues } from "@/lib/auth-schemas";
import { getApiErrorMessage } from "@/lib/api/auth";
import { useAuth } from "@/lib/store/auth-context";
import { PasswordField, TextField } from "./auth-field";
import { AuthLoadingScreen } from "./auth-guard";

function safeNext(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/chat";
}

export function SignupForm() {
  const auth = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const reduceMotion = useReducedMotion();
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  useEffect(() => {
    if (auth.status === "authenticated" && !created) {
      router.replace(next);
    }
  }, [auth.status, created, next, router]);

  if (auth.status === "loading") {
    return <AuthLoadingScreen />;
  }

  const submitting = auth.isSigningUp || auth.isLoggingIn;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await auth.signup(values);
      setCreated(true);
      // The backend does not open a session on signup, so log in with
      // the same credentials to land the user straight in the app.
      await auth.login({ email: values.email, password: values.password });
      router.replace(next);
    } catch (error) {
      setCreated(false);
      setFormError(getApiErrorMessage(error));
    }
  });

  if (created) {
    return (
      <motion.div
        initial={reduceMotion ? undefined : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className="w-full max-w-[420px] text-center"
      >
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
          <Check className="size-6" aria-hidden />
        </span>
        <h1 className="pt-6 font-serif text-4xl italic leading-tight text-foreground">
          Account created.
        </h1>
        <p className="flex items-center justify-center gap-2 pt-4 text-[15px] text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Logging you in…
        </p>
      </motion.div>
    );
  }

  return (
    <div className="w-full max-w-[420px]">
      <motion.h1
        initial={reduceMotion ? undefined : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="font-serif text-5xl italic leading-[1.05] tracking-[-0.01em] text-foreground"
      >
        Create your account.
      </motion.h1>
      <motion.p
        initial={reduceMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="pt-4 text-[16px] leading-relaxed text-muted-foreground"
      >
        Save your diet, allergens and budget once. They get checked on
        every order.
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
            id="name"
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            error={errors.name?.message}
            {...register("name")}
          />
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
            autoComplete="new-password"
            placeholder="8+ characters, letters and a number"
            error={errors.password?.message}
            {...register("password")}
          />
          <PasswordField
            id="confirmPassword"
            label="Confirm password"
            autoComplete="new-password"
            placeholder="Repeat your password"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />
        </div>

        {formError ? (
          <motion.p
            key={formError}
            role="alert"
            initial={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 rounded-2xl bg-destructive-soft px-4 py-3 text-[13.5px] leading-relaxed text-destructive"
          >
            {formError}
          </motion.p>
        ) : null}

        <motion.button
          type="submit"
          whileTap={reduceMotion ? undefined : { scale: 0.98 }}
          disabled={submitting}
          className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-medium text-primary-foreground transition hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {auth.isSigningUp ? "Creating your account…" : "Logging you in…"}
            </>
          ) : (
            "Sign up"
          )}
        </motion.button>
      </motion.form>

      <p className="pt-7 text-center text-[14px] text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-foreground underline decoration-border-strong underline-offset-4 transition hover:decoration-primary"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}
