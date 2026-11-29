import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const badgeVariants = cva(
  "inline-flex items-center rounded-sm px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-wood/15 dark:bg-saloon-surface-light text-ink dark:text-saloon-text",
        gold: "most-wanted-badge text-ink font-display",
        rust: "bg-rust text-parchment-light font-display",
        outline: "border border-wood/30 text-ink dark:text-saloon-text",
        success: "bg-emerald-700/15 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
