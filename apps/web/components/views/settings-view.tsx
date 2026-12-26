"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Bell,
  Check,
  Flame,
  Loader2,
  LogOut,
  MapPin,
  Save,
  User,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import {
  getApiErrorMessage,
  updateProfile,
  type UpdateProfilePayload,
} from "@/lib/api/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const coordinateSchema = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      const parsed = Number(value);
      return !Number.isNaN(parsed) && parsed >= min && parsed <= max;
    }, `${label} must be between ${min} and ${max}`);

const settingsSchema = z.object({
  name: z.string().trim().min(2, "Please add your name"),
  email: z.string().trim().email("That email looks off"),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^[+\d][\d\s-]{7,19}$/.test(value),
      "Add a valid phone number",
    ),
  city: z.string().trim().max(100),
  address: z.string().trim().max(500),
  latitude: coordinateSchema("Latitude", -90, 90),
  longitude: coordinateSchema("Longitude", -180, 180),
  diet: z.enum(["veg", "nonveg", "jain", "eggetarian"]),
  allergens: z.string().trim().max(500),
  defaultBudget: z.number().int().min(0).max(100_000),
  spicePreference: z.enum(["Mild", "Medium", "Hot"]),
  notifications: z.boolean(),
});

type SettingsValues = z.infer<typeof settingsSchema>;

type DietOption = SettingsValues["diet"];
const DIET_OPTIONS: { value: DietOption; label: string }[] = [
  { value: "veg", label: "Vegetarian" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-vegetarian" },
];

const SPICE_LABELS: Record<string, SettingsValues["spicePreference"]> = {
  mild: "Mild",
  medium: "Medium",
  hot: "Hot",
};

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
        checked
          ? "bg-forest shadow-[0_2px_12px_rgba(47,74,58,0.4)]"
          : "bg-muted-dark",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={cn(
          "absolute top-1 size-5 rounded-full shadow",
          checked ? "right-1 bg-white" : "left-1 bg-white",
        )}
      />
    </button>
  );
}

export function SettingsView() {
  const auth = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const profile = auth.user?.profile;
  const displayName = auth.user?.user.name ?? "";
  const displayEmail = auth.user?.user.email ?? "";

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      name: displayName,
      email: displayEmail,
      phone: profile?.phone ?? "",
      city: profile?.city ?? "",
      address: profile?.deliveryAddress ?? "",
      latitude: profile?.latitude != null ? String(profile.latitude) : "",
      longitude: profile?.longitude != null ? String(profile.longitude) : "",
      diet: (profile?.diet as SettingsValues["diet"] | undefined) ?? "nonveg",
      allergens: profile?.allergens.join(", ") ?? "",
      defaultBudget: profile?.defaultBudget ?? 500,
      spicePreference: profile
        ? (SPICE_LABELS[profile.spicePreference] ?? "Medium")
        : "Medium",
      notifications: profile?.notifications ?? true,
    },
  });

  const diet = watch("diet");
  const notifications = watch("notifications");
  const spice = watch("spicePreference");

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const payload: UpdateProfilePayload = {
      name: values.name,
      phone: values.phone.trim() === "" ? null : values.phone.trim(),
      city: values.city.trim(),
      deliveryAddress:
        values.address.trim() === "" ? null : values.address.trim(),
      latitude: values.latitude.trim() === "" ? null : Number(values.latitude),
      longitude:
        values.longitude.trim() === "" ? null : Number(values.longitude),
      diet: values.diet,
      allergens: values.allergens
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean),
      defaultBudget: values.defaultBudget,
      spicePreference:
        values.spicePreference.toLowerCase() as UpdateProfilePayload["spicePreference"],
      notifications: values.notifications,
    };

    try {
      const me = await updateProfile(payload);
      queryClient.setQueryData(["me"], me);
    } catch (error) {
      setFormError(getApiErrorMessage(error));
      return;
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  });

  const inputClass =
    "w-full rounded-[18px] border border-border bg-muted px-4 py-3 text-[14px] text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-accent/50 focus:ring-4 focus:ring-accent/10 disabled:opacity-60";

  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="chat-bg min-h-full">
      <div className="mx-auto w-full max-w-[680px] px-5 py-8 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="text-[28px] font-extrabold tracking-tight text-foreground">
            Settings
          </h1>
          <p className="pt-1 text-[14px] text-muted-foreground">
            Saved preferences apply to every order, through any assistant.
          </p>
        </motion.div>

        <div className="mt-6 flex items-center gap-4 rounded-panel border border-border bg-surface p-5 shadow-[0_16px_44px_rgba(38,53,43,0.4)]">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-forest text-[17px] font-extrabold text-white">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-bold tracking-tight text-foreground">
              {displayName}
            </p>
            <p className="truncate text-[13px] text-muted-foreground">
              {displayEmail}
              {profile?.phone ? ` · ${profile.phone}` : ""}
            </p>
            {profile ? (
              <div className="flex flex-wrap gap-1.5 pt-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent">
                  <UtensilsCrossed className="size-3" aria-hidden />
                  {{
                    veg: "Vegetarian",
                    jain: "Jain",
                    eggetarian: "Eggetarian",
                    nonveg: "Non-vegetarian",
                  }[profile.diet.toLowerCase()] ?? profile.diet}
                </span>
                {profile.defaultBudget > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground/70 ring-1 ring-border">
                    <Wallet className="size-3 text-accent" aria-hidden />
                    Usually ₹{profile.defaultBudget}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground/70 ring-1 ring-border">
                  <Flame className="size-3 text-[#b45a1b]" aria-hidden />
                  {SPICE_LABELS[profile.spicePreference] ??
                    profile.spicePreference}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          noValidate
          className="mt-4 space-y-7 rounded-panel border border-border bg-surface p-5 shadow-[0_16px_44px_rgba(38,53,43,0.4)] sm:p-6"
        >
          <section>
            <h2 className="flex items-center gap-2.5 pb-4 text-[15px] font-extrabold tracking-tight text-foreground">
              <span className="flex size-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <User className="size-4" aria-hidden />
              </span>
              Account
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-name"
                  className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
                >
                  Full name
                </label>
                <input
                  id="settings-name"
                  className={inputClass}
                  placeholder="Your name"
                  {...register("name")}
                />
                {errors.name ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">
                    {errors.name.message}
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="settings-phone"
                  className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
                >
                  Phone
                </label>
                <input
                  id="settings-phone"
                  className={inputClass}
                  placeholder="+91 98765 43210"
                  inputMode="tel"
                  {...register("phone")}
                />
                {errors.phone ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">
                    {errors.phone.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="pt-4">
              <label
                htmlFor="settings-email"
                className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
              >
                Email
              </label>
              <input
                id="settings-email"
                className={inputClass}
                type="email"
                disabled
                {...register("email")}
              />
              <p className="pt-1.5 text-[12px] text-muted-foreground">
                Email is used to sign in and cannot be changed here yet.
              </p>
            </div>
          </section>

          <section className="border-t border-border pt-6">
            <h2 className="flex items-center gap-2.5 pb-4 text-[15px] font-extrabold tracking-tight text-foreground">
              <span className="flex size-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <MapPin className="size-4" aria-hidden />
              </span>
              Delivery
            </h2>
            <div>
              <label
                htmlFor="settings-address"
                className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
              >
                Default delivery address
              </label>
              <textarea
                id="settings-address"
                rows={2}
                className={cn(inputClass, "resize-none")}
                placeholder="Flat, street, landmark"
                {...register("address")}
              />
              {errors.address ? (
                <p className="pt-1.5 text-[12px] text-[#b3261e]">
                  {errors.address.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 pt-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="settings-city"
                  className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
                >
                  City
                </label>
                <input
                  id="settings-city"
                  className={inputClass}
                  placeholder="Bengaluru"
                  {...register("city")}
                />
                {errors.city ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">
                    {errors.city.message}
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="settings-latitude"
                  className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
                >
                  Latitude{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </label>
                <input
                  id="settings-latitude"
                  className={inputClass}
                  placeholder="12.9716"
                  inputMode="decimal"
                  {...register("latitude")}
                />
                {errors.latitude ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">
                    {errors.latitude.message}
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="settings-longitude"
                  className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
                >
                  Longitude{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </label>
                <input
                  id="settings-longitude"
                  className={inputClass}
                  placeholder="77.5946"
                  inputMode="decimal"
                  {...register("longitude")}
                />
                {errors.longitude ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">
                    {errors.longitude.message}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          <section className="border-t border-border pt-6">
            <h2 className="flex items-center gap-2.5 pb-4 text-[15px] font-extrabold tracking-tight text-foreground">
              <span className="flex size-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <UtensilsCrossed className="size-4" aria-hidden />
              </span>
              Food preferences
            </h2>

            <p className="pb-2 text-[13px] font-semibold text-foreground/90">
              Diet
            </p>
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              role="radiogroup"
              aria-label="Diet preference"
            >
              {DIET_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={diet === option.value}
                  onClick={() =>
                    setValue("diet", option.value, { shouldValidate: true })
                  }
                  className={cn(
                    "rounded-full border px-3 py-2.5 text-[13px] transition-all duration-200 cursor-pointer",
                    diet === option.value
                      ? "border-forest bg-forest font-bold text-white shadow-[0_4px_16px_rgba(47,74,58,0.3)]"
                      : "border-border bg-background/60 font-medium text-muted-foreground hover:border-muted-dark hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {errors.diet ? (
              <p className="pt-1.5 text-[12px] text-[#b3261e]">
                {errors.diet.message}
              </p>
            ) : null}

            <div className="grid gap-4 pt-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-allergens"
                  className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
                >
                  Allergens to avoid
                </label>
                <input
                  id="settings-allergens"
                  className={inputClass}
                  placeholder="peanut, dairy, gluten"
                  {...register("allergens")}
                />
                <p className="pt-1.5 text-[12px] text-muted-foreground">
                  Separate with commas.
                </p>
                {errors.allergens ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">
                    {errors.allergens.message}
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="settings-budget"
                  className="pb-1.5 block text-[13px] font-semibold text-foreground/90"
                >
                  Usual budget (₹)
                </label>
                <input
                  id="settings-budget"
                  className={inputClass}
                  type="number"
                  min={0}
                  max={100000}
                  inputMode="numeric"
                  {...register("defaultBudget", { valueAsNumber: true })}
                />
                {errors.defaultBudget ? (
                  <p className="pt-1.5 text-[12px] text-[#b3261e]">
                    {errors.defaultBudget.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
              <p className="text-[14px] font-medium text-foreground">
                Spice, as you like it
              </p>
              <div className="flex rounded-full bg-muted p-1 ring-1 ring-border">
                {(["Mild", "Medium", "Hot"] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() =>
                      setValue("spicePreference", level, {
                        shouldValidate: true,
                      })
                    }
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-[13px] transition-all duration-200 cursor-pointer",
                      spice === level
                        ? "bg-forest font-bold text-white shadow-[0_2px_10px_rgba(47,74,58,0.35)]"
                        : "font-medium text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-6">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Bell className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-[14px] font-medium text-foreground">
                    Order updates
                  </p>
                  <p className="text-[12.5px] text-muted-foreground">
                    Gentle nudges when your food is on its way.
                  </p>
                </div>
              </div>
              <Toggle
                label="Order updates"
                checked={notifications}
                onChange={(v) =>
                  setValue("notifications", v, { shouldValidate: true })
                }
              />
            </div>
          </section>

          {formError ? (
            <motion.p
              key={formError}
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-[13.5px] leading-relaxed text-[#b3261e]"
            >
              {formError}
            </motion.p>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            {saved ? (
              <motion.span
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                className="inline-flex items-center gap-1.5 text-[13px] font-bold text-accent"
              >
                <Check className="size-4" /> Saved
              </motion.span>
            ) : null}
            <Button
              type="submit"
              size="md"
              className="rounded-full bg-forest px-6 font-bold text-white shadow-[0_6px_20px_rgba(47,74,58,0.3)] hover:bg-accent-dark"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-surface p-5 shadow-[0_16px_44px_rgba(38,53,43,0.4)]">
          <div>
            <p className="text-[14px] font-medium text-foreground">Session</p>
            <p className="pt-0.5 text-[12.5px] text-muted-foreground">
              Signed in as {displayEmail}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="md"
            className="rounded-full border-red-400/30 bg-red-500/10 px-5 font-semibold text-[#b3261e] hover:bg-red-500/20 hover:text-[#b3261e]"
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
    </div>
  );
}
