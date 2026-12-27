import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium leading-none",
        className,
      )}
      {...props}
    />
  );
}

export function VegDot({ vegetarian }: { vegetarian: boolean }) {
  return (
    <span
      aria-label={vegetarian ? "Vegetarian" : "Non vegetarian"}
      title={vegetarian ? "Vegetarian" : "Non vegetarian"}
      className={cn(
        "inline-flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] bg-surface",
        vegetarian ? "border-success" : "border-destructive",
      )}
    >
      <span
        className={cn(
          "size-2 rounded-full",
          vegetarian ? "bg-success" : "bg-destructive",
        )}
      />
    </span>
  );
}
