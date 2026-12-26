"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Scroll reveal wrapper. Content starts slightly lower and transparent, then
 * settles into place when it enters the viewport. With reduced motion (or no
 * IntersectionObserver) the content is shown immediately by CSS fallback.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  /** Delay in milliseconds, useful for staggered grids. */
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // Old browsers and background tabs cannot report intersections. Show the
    // content immediately there so it is never stuck invisible.
    if (typeof IntersectionObserver === "undefined" || document.visibilityState === "hidden") {
      node.setAttribute("data-visible", "true");
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-reveal=""
      data-visible={visible ? "true" : "false"}
      style={delay > 0 ? ({ "--reveal-delay": `${delay}ms` } as CSSProperties) : undefined}
      className={cn("reveal", className)}
    >
      {children}
    </div>
  );
}
