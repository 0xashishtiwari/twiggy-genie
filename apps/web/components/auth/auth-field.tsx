"use client";

import { forwardRef, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export const authInputClass =
  "h-12 w-full rounded-full border border-border-strong bg-surface px-5 text-[15px] text-foreground outline-none transition placeholder:text-foreground-faint focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:opacity-60";

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}

function FieldShell({ id, label, error, children }: FieldShellProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[13.5px] font-medium text-foreground-secondary"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="pt-1.5 text-[13px] text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  ({ label, error, id, className, ...props }, ref) => (
    <FieldShell id={id ?? ""} label={label} error={error}>
      <input
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        className={cn(authInputClass, className)}
        {...props}
      />
    </FieldShell>
  ),
);
TextField.displayName = "TextField";

interface PasswordFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ label, error, id, className, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    return (
      <FieldShell id={id ?? ""} label={label} error={error}>
        <div className="relative">
          <input
            ref={ref}
            id={id}
            type={visible ? "text" : "password"}
            aria-invalid={Boolean(error)}
            className={cn(authInputClass, "pr-13", className)}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            tabIndex={-1}
            className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-foreground-muted transition hover:bg-muted hover:text-foreground cursor-pointer"
          >
            {visible ? (
              <EyeOff className="size-[18px]" />
            ) : (
              <Eye className="size-[18px]" />
            )}
          </button>
        </div>
      </FieldShell>
    );
  },
);
PasswordField.displayName = "PasswordField";
