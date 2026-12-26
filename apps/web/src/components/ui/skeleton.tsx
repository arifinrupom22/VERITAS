import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** Loading placeholder. Uses the soft pulse; reduced motion is handled globally. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("animate-pulse-soft rounded-md bg-elevated", className)}
      {...props}
    />
  );
}
