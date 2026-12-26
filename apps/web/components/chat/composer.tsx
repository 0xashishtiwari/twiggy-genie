"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowUp, Sparkles, Square } from "lucide-react";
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
      <div
        className={cn(
          "rounded-[28px] border border-white/10 bg-[#171e18]/95 shadow-[0_16px_44px_rgba(0,0,0,0.45)] backdrop-blur transition-all duration-200",
          "focus-within:border-pop/50 focus-within:ring-4 focus-within:ring-pop/[0.12]",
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
          className="max-h-[160px] w-full resize-none bg-transparent px-5 pb-1 pt-4 text-[15.5px] leading-relaxed text-white outline-none placeholder:text-white/35 disabled:opacity-60"
        />

        <div className="flex items-center gap-2 px-3 pb-3 pt-1.5">
          <span className="hidden items-center gap-1.5 rounded-full bg-pop/15 px-3 py-1.5 text-[11.5px] font-bold text-pop sm:inline-flex">
            <Sparkles className="size-3.5" aria-hidden />
            Genie
          </span>
          <span className="hidden text-[11.5px] text-white/35 md:inline">
            Enter to send · Shift + Enter for a new line
          </span>

          <div className="ml-auto flex items-center gap-2">
            {disabled && onStop ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-red-500 px-4 text-[13px] font-bold text-white shadow-[0_4px_16px_rgba(239,68,68,0.4)] transition-all duration-200 hover:bg-red-400 active:scale-95"
              >
                <Square className="size-3.5 fill-current" aria-hidden />
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canSend}
                aria-label="Send message"
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-full transition-all duration-200 active:scale-95 cursor-pointer",
                  canSend
                    ? "bg-pop text-pop-ink shadow-[0_4px_18px_rgba(183,240,74,0.4)] hover:bg-pop-dark"
                    : "cursor-not-allowed bg-white/[0.08] text-white/30",
                )}
              >
                <ArrowUp className="size-5" aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-1 pt-3">
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={disabled}
            onClick={() => onSend(chip.prompt)}
            className="shrink-0 cursor-pointer rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-[12px] font-medium text-white/60 backdrop-blur-sm transition-all duration-200 hover:border-pop/50 hover:bg-pop/10 hover:text-pop active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {errors.message ? (
        <p className="pt-2 pl-2 text-[12px] font-medium text-red-300">
          {errors.message.message}
        </p>
      ) : (
        <p className="pt-2.5 text-center text-[11.5px] text-white/30">
          Genie can make mistakes. Always review your order before confirming.
        </p>
      )}
    </form>
  );
}
