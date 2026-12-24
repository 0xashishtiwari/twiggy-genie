"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Bell, Check, Leaf, LogOut, Save } from "lucide-react";
import type { UserProfile } from "@/lib/types";
import { useApp } from "@/lib/store/app-context";
import { useAuth } from "@/lib/store/auth-context";
import { apiClient } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const settingsSchema = z.object({
  name: z.string().trim().min(2, "Please add your name"),
  email: z.string().trim().email("That email looks off"),
  phone: z
    .string()
    .trim()
    .refine((v) => /^[+\d][\d\s-]{8,14}$/.test(v), "Add a valid phone number"),
  address: z.string().trim().min(8, "Please add your usual delivery address"),
  vegOnly: z.boolean(),
  spicePreference: z.enum(["Mild", "Medium", "Hot"]),
  notifications: z.boolean(),
});

type SettingsValues = z.infer<typeof settingsSchema>;

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 cursor-pointer",
        checked ? "bg-accent" : "bg-muted-dark/70",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={cn(
          "absolute top-1 size-5 rounded-full bg-white shadow",
          checked ? "right-1" : "left-1",
        )}
      />
    </button>
  );
}

export function SettingsView() {
  const app = useApp();
  const auth = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      ...app.user,
      name: auth.user?.user.name ?? app.user.name,
      email: auth.user?.user.email ?? app.user.email,
      address: auth.user?.profile.deliveryAddress ?? app.user.address,
      vegOnly: auth.user ? auth.user.profile.diet === "veg" : app.user.vegOnly,
    },
  });

  const vegOnly = watch("vegOnly");
  const notifications = watch("notifications");
  const spice = watch("spicePreference");

  const onSubmit = handleSubmit((values) => {
    const next: UserProfile = values;
    app.updateUser(next);
    // Best-effort sync to the backend profile. The local app state
    // stays the source of truth for settings the API does not cover
    // yet (phone, spice preference, notifications), so failures here
    // never block the UI.
    void apiClient
      .patch("/users/me", {
        name: values.name,
        deliveryAddress: values.address,
        diet: values.vegOnly ? "veg" : undefined,
      })
      .catch(() => undefined);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  });

  const inputClass =
    "w-full rounded-[18px] border border-border bg-background/60 px-4 py-3 text-[14px] text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-accent/40 focus:bg-surface focus:ring-4 focus:ring-accent/10";

  const initials = app.user.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="mx-auto w-full max-w-[680px] px-5 py-8 sm:px-8">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className="font-serif text-[28px] font-semibold italic tracking-tight text-foreground">Settings</h1>
        <p className="pt-1 text-[14px] text-muted-foreground">
          Saved preferences apply to every order.
        </p>
      </motion.div>

      <div className="mt-6 flex items-center gap-4 rounded-panel border border-border bg-surface p-5 shadow-soft">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[17px] font-semibold text-accent-dark">
          {initials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[16px] font-semibold text-foreground">{app.user.name}</p>
          <p className="truncate text-[13px] text-muted-foreground">
            {app.user.email} · {app.user.phone}
          </p>
        </div>
      </div>

      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-4 space-y-4 rounded-panel border border-border bg-surface p-5 shadow-soft sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-name" className="pb-1.5 block text-[13px] font-medium text-foreground">
              Full name
            </label>
            <input id="settings-name" className={inputClass} placeholder="Your name" {...register("name")} />
            {errors.name ? <p className="pt-1.5 text-[12px] text-[#b3261e]">{errors.name.message}</p> : null}
          </div>
          <div>
            <label htmlFor="settings-phone" className="pb-1.5 block text-[13px] font-medium text-foreground">
              Phone
            </label>
            <input id="settings-phone" className={inputClass} placeholder="+91 98765 43210" inputMode="tel" {...register("phone")} />
            {errors.phone ? <p className="pt-1.5 text-[12px] text-[#b3261e]">{errors.phone.message}</p> : null}
          </div>
        </div>

        <div>
          <label htmlFor="settings-email" className="pb-1.5 block text-[13px] font-medium text-foreground">
            Email
          </label>
          <input id="settings-email" className={inputClass} placeholder="you@example.com" type="email" {...register("email")} />
          {errors.email ? <p className="pt-1.5 text-[12px] text-[#b3261e]">{errors.email.message}</p> : null}
        </div>

        <div>
          <label htmlFor="settings-address" className="pb-1.5 block text-[13px] font-medium text-foreground">
            Default delivery address
          </label>
          <textarea id="settings-address" rows={2} className={cn(inputClass, "resize-none")} placeholder="Flat, street, landmark" {...register("address")} />
          {errors.address ? <p className="pt-1.5 text-[12px] text-[#b3261e]">{errors.address.message}</p> : null}
        </div>

        <div className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#eaf5ec] text-[#1a7a34]">
                <Leaf className="size-4" />
              </span>
              <div>
                <p className="text-[14px] font-medium text-foreground">Vegetarian only</p>
                <p className="text-[12.5px] text-muted-foreground">
                  Genie will only suggest veg dishes.
                </p>
              </div>
            </div>
            <Toggle
              label="Vegetarian only"
              checked={vegOnly}
              onChange={(v) => setValue("vegOnly", v, { shouldValidate: true })}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-dark">
                <Bell className="size-4" />
              </span>
              <div>
                <p className="text-[14px] font-medium text-foreground">Order updates</p>
                <p className="text-[12.5px] text-muted-foreground">
                  Gentle nudges when your food is on its way.
                </p>
              </div>
            </div>
            <Toggle
              label="Order updates"
              checked={notifications}
              onChange={(v) => setValue("notifications", v, { shouldValidate: true })}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[14px] font-medium text-foreground">Spice, as you like it</p>
            <div className="flex rounded-full bg-muted p-1">
              {(["Mild", "Medium", "Hot"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setValue("spicePreference", level, { shouldValidate: true })}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-[13px] transition-all duration-200 cursor-pointer",
                    spice === level
                      ? "bg-surface font-medium text-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          {saved ? (
            <motion.span
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1a7a34]"
            >
              <Check className="size-4" /> Saved
            </motion.span>
          ) : null}
          <Button type="submit" size="md" className="rounded-2xl px-6">
            <Save className="size-4" />
            Save changes
          </Button>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-surface p-5 shadow-soft">
        <div>
          <p className="text-[14px] font-medium text-foreground">Session</p>
          <p className="pt-0.5 text-[12.5px] text-muted-foreground">
            Signed in as {auth.user?.user.email ?? app.user.email}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="md"
          className="rounded-2xl px-5 text-[#b3261e] hover:border-[#b3261e]/30 hover:bg-[#fdf0ef]"
          disabled={auth.isLoggingOut}
          onClick={() => {
            void auth.logout().finally(() => router.replace("/login"));
          }}
        >
          <LogOut className="size-4" />
          {auth.isLoggingOut ? "Logging out…" : "Log out"}
        </Button>
      </div>
    </div>
  );
}
