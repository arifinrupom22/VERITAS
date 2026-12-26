"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

type HorizontalScrollRegionProps = {
  /** Accessible name for the region, announced by screen readers. */
  label: string;
  className?: string;
  children: ReactNode;
};

/**
 * Focusable horizontal scroll area. ArrowLeft and ArrowRight scroll the content
 * sideways when the region has focus. Tab order, screen-reader roles and native
 * touch and wheel scrolling are not changed.
 */
export function HorizontalScrollRegion({
  label,
  className,
  children,
}: HorizontalScrollRegionProps) {
  const regionRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;

    const region = regionRef.current;
    if (!region) return;

    const step = Math.max(160, Math.round(region.clientWidth * 0.8));
    event.preventDefault();
    region.scrollBy({
      left: event.key === "ArrowRight" ? step : -step,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  return (
    <div
      ref={regionRef}
      role="region"
      aria-label={label}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
        className,
      )}
    >
      {children}
    </div>
  );
}
