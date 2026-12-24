"use client";

import { useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowUp, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const composerSchema = z.object({
  message: z.string().trim().min(1, "Type something first").max(1000),
});

type ComposerValues = z.infer<typeof composerSchema>;

interface ComposerProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export function Composer({ onSend, disabled = false }: ComposerProps) {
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
      el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    },
  });

  const submit = handleSubmit((values) => {
    onSend(values.message);
    reset({ message: "" });
    requestAnimationFrame(() => {
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    });
  });

  return (
    <form onSubmit={submit} className="w-full" noValidate>
      <div
        className={cn(
          "flex items-end gap-2 rounded-[26px] border border-border bg-surface p-2 pl-4 shadow-soft transition-all duration-200",
          "focus-within:border-accent/40 focus-within:ring-4 focus-within:ring-accent/10",
        )}
      >
        <Sparkles className="mb-2.5 size-[18px] shrink-0 text-muted-foreground" aria-hidden />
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
          className="max-h-[140px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/80 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full transition-all duration-200 active:scale-95 cursor-pointer",
            canSend
              ? "bg-accent text-white shadow-[0_4px_14px_rgba(244,119,69,0.35)] hover:bg-accent-dark"
              : "cursor-not-allowed bg-muted text-muted-foreground/60",
          )}
        >
          <ArrowUp className="size-[18px]" />
        </button>
      </div>
      {errors.message ? (
        <p className="pt-2 pl-2 text-[12px] text-[#b3261e]">{errors.message.message}</p>
      ) : (
        <p className="pt-2.5 pl-2 text-center text-[12px] text-muted-foreground/80">
          Genie can make mistakes. Always review your order before confirming.
        </p>
      )}
    </form>
  );
}
