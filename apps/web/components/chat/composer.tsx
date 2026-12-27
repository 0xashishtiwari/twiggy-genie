"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowUp, Square } from "lucide-react";
import { cn } from "@/lib/utils";

const composerSchema = z.object({
  message: z.string().trim().min(1, "Type something first").max(1000),
});

type ComposerValues = z.infer<typeof composerSchema>;

interface ComposerProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  onStop?: () => void;
}

const QUICK_PROMPTS = [
  { label: "My usual", prompt: "my usual" },
  { label: "Popular dishes", prompt: "Show me your most popular dishes" },
  { label: "Under ₹300", prompt: "Find me good dishes under ₹300" },
  { label: "Healthy lunch", prompt: "Something healthy for lunch" },
  { label: "Something sweet", prompt: "I want something sweet" },
];

export function Composer({ onSend, disabled = false, onStop }: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ComposerValues>({
    resolver: zodResolver(composerSchema),
    defaultValues: { message: "" },
  });

  const value = watch("message") ?? "";
  const canSend = value.trim().length > 0 && !disabled;
  const messageField = register("message", {
    onChange: () => {
      const el = textareaRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    },
  });

  const submit = handleSubmit((values) => {
    onSend(values.message);
    reset({ message: "" });
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.focus();
      }
    });
  });

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  return (
    <form onSubmit={submit} className="w-full" noValidate>
      {/* Quick suggestions sit above the composer */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2.5">
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={disabled}
            onClick={() => onSend(chip.prompt)}
            className="shrink-0 cursor-pointer rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-[12px] font-medium text-foreground-secondary shadow-xs backdrop-blur transition-all duration-200 hover:border-primary/40 hover:bg-muted/60 hover:text-foreground active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div
        className={cn(
          "flex items-end gap-2 rounded-2xl border border-border bg-surface/90 p-2 shadow-lift backdrop-blur transition-all duration-200",
          "focus-within:border-primary/40 focus-within:shadow-lift focus-within:ring-4 focus-within:ring-primary/10",
          disabled && "opacity-90",
        )}
      >
        <textarea
          {...messageField}
          ref={(el) => {
            messageField.ref(el);
            textareaRef.current = el;
          }}
          rows={1}
          placeholder="Ask Genie for something delicious…"
          aria-label="Message Twiggy Genie"
          disabled={disabled}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          className="max-h-[160px] min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-[14px] leading-6 text-foreground-secondary outline-none placeholder:text-foreground-faint disabled:opacity-60"
        />

        {disabled && onStop ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs transition-all duration-200 hover:bg-primary-hover active:scale-95"
          >
            <Square className="size-3.5 fill-current" aria-hidden />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full transition-all duration-200 active:scale-95 cursor-pointer",
              canSend
                ? "bg-gradient-to-br from-primary-hover to-primary-hover text-primary-foreground shadow-lift hover:shadow-lift"
                : "cursor-not-allowed bg-muted text-foreground-faint",
            )}
          >
            <ArrowUp className="size-[18px]" aria-hidden />
          </button>
        )}
      </div>

      {errors.message ? (
        <p className="pt-2 pl-2 text-[12px] font-medium text-destructive">
          {errors.message.message}
        </p>
      ) : null}
    </form>
  );
}
