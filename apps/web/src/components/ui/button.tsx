import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap",
    "transition-[background-color,border-color,color,box-shadow,transform] duration-200 outline-none select-none",
    "focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        primary:
          "border border-foreground/15 bg-primary text-primary-foreground shadow-[3px_3px_0_0_rgb(26_23_18/0.85)] hover:-translate-x-px hover:-translate-y-px hover:bg-primary/95 hover:shadow-[4px_4px_0_0_rgb(26_23_18/0.85)] active:translate-x-0 active:translate-y-0 active:shadow-none",
        secondary:
          "border border-foreground/20 bg-surface text-foreground shadow-[2px_2px_0_0_rgb(26_23_18/0.12)] hover:-translate-y-px hover:border-foreground/40 hover:bg-elevated active:translate-y-0 active:shadow-none",
        outline:
          "border border-foreground/25 bg-transparent text-foreground hover:border-primary/60 hover:bg-primary/8",
        ghost: "text-muted-foreground hover:bg-elevated hover:text-foreground",
        success: "bg-success text-success-foreground hover:bg-success/90 active:translate-y-px",
        danger: "bg-danger text-danger-foreground hover:bg-danger/90 active:translate-y-px",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child element instead of a native button (for links). */
    asChild?: boolean;
  };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
