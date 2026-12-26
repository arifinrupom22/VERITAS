import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** VERITAS brand mark: an ink stamp with a "V" signal path and a brick seal dot. */
export function Logo({
  className,
  wordmark = true,
  ...props
}: ComponentProps<"span"> & { wordmark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-foreground", className)} {...props}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="#1A1712" />
        <rect
          x="2.5"
          y="2.5"
          width="27"
          height="27"
          rx="4"
          fill="none"
          stroke="#F2ECDF"
          strokeOpacity="0.28"
          strokeWidth="1"
        />
        <path
          d="M9 9.5 16 19.5 23 9.5"
          fill="none"
          stroke="#F2ECDF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="23.5" r="2.2" fill="#B23A22" />
      </svg>
      {wordmark ? (
        <span className="font-display text-[17px] font-semibold tracking-[0.16em]">VERITAS</span>
      ) : null}
    </span>
  );
}
