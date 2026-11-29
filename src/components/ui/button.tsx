import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-rust text-parchment-light hover:bg-rust-light shadow-md font-display tracking-wider",
        secondary:
          "bg-wood/15 dark:bg-saloon-surface-light text-ink dark:text-saloon-text hover:bg-wood/25",
        gold: "bg-gold text-ink hover:bg-gold-light shadow-md font-display tracking-wider",
        outline:
          "border-2 border-wood/30 dark:border-saloon-surface-light bg-transparent hover:bg-wood/10 text-ink dark:text-saloon-text",
        ghost: "hover:bg-wood/10 dark:hover:bg-saloon-surface text-ink dark:text-saloon-text",
        destructive: "bg-rust-dark text-parchment-light hover:bg-rust",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
