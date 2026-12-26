"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Small dropdown helper: open state, outside-click and Escape handling.
 * Returns focus to the trigger when the popover closes with Escape.
 * Refs are returned as props objects (not ref objects) so components never read
 * `.current` during render.
 */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return {
    open,
    setOpen,
    toggle: () => setOpen((value) => !value),
    containerRef,
    triggerRef,
    panelId,
    containerProps: { ref: containerRef },
    triggerProps: { ref: triggerRef },
  };
}
