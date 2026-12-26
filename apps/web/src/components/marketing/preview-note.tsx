import { Info } from "lucide-react";
import type { ReactNode } from "react";

/** Small honest note that marks what is live and what is planned. */
export function PreviewNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 border-l-2 border-primary/60 pl-3 text-xs leading-relaxed text-muted-foreground">
      <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
