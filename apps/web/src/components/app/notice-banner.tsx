"use client";

import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

import { cn } from "@/lib/utils";

type NoticeBannerProps = {
  tone?: "success" | "info" | "error";
  title?: string;
  children?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
};

const toneStyles = {
  success: {
    box: "border-success/30 bg-success/10",
    icon: "text-success",
    Icon: CircleCheck,
  },
  info: {
    box: "border-primary/25 bg-primary/8",
    icon: "text-primary",
    Icon: Info,
  },
  error: {
    box: "border-danger/30 bg-danger/10",
    icon: "text-danger",
    Icon: CircleAlert,
  },
} as const;

/** Inline status or notice banner. Success and info use role="status"; errors use role="alert". */
export function NoticeBanner({
  tone = "info",
  title,
  children,
  onDismiss,
  className,
}: NoticeBannerProps) {
  const styles = toneStyles[tone];
  const Icon = styles.Icon;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-xl border p-4 text-sm", styles.box, className)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", styles.icon)} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title ? <p className="font-medium text-foreground">{title}</p> : null}
        {children ? (
          <div className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{children}</div>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="-m-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 outline-none hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
