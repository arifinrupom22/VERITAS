"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Scrolls to the section named by the URL hash.
 *
 * Works for direct page loads, route changes with a hash (for example
 * "/features#capabilities") and browser back/forward navigation.
 * Next.js resets scroll during hydration and route changes, and the target section
 * can render after the first paint, so the jump is retried for about one second.
 * In-page anchor clicks already scroll through the browser or Next.js Link.
 */

// Retry delays cover hydration, streamed sections and the router scroll reset.
const RETRY_DELAYS_MS = [0, 100, 300, 600, 1000];

function scrollToHash() {
  const rawHash = window.location.hash;
  if (rawHash.length < 2) return;

  let id: string;
  try {
    id = decodeURIComponent(rawHash.slice(1));
  } catch {
    return;
  }

  document.getElementById(id)?.scrollIntoView({ behavior: "instant", block: "start" });
}

export function HashScroll() {
  const pathname = usePathname();

  // Runs on first load and again after every route change, once the new page has
  // rendered and the root layout stays mounted.
  useEffect(() => {
    if (!window.location.hash) return;

    let cancelled = false;
    const run = () => {
      if (!cancelled) scrollToHash();
    };

    const frame = requestAnimationFrame(run);
    const timers = RETRY_DELAYS_MS.map((delay) => window.setTimeout(run, delay));
    window.addEventListener("load", run, { once: true });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("load", run);
    };
  }, [pathname]);

  // Handles hash-only changes and browser back/forward within the same route.
  useEffect(() => {
    let timers: number[] = [];
    const handleLocationChange = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      scrollToHash();
      timers = [window.setTimeout(scrollToHash, 100), window.setTimeout(scrollToHash, 300)];
    };

    window.addEventListener("hashchange", handleLocationChange);
    window.addEventListener("popstate", handleLocationChange);
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("hashchange", handleLocationChange);
      window.removeEventListener("popstate", handleLocationChange);
    };
  }, []);

  return null;
}
