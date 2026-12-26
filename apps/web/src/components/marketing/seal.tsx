import { cn } from "@/lib/utils";

/** Rotating circular stamp used as an editorial accent on the hero card. */
export function Seal({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={cn("animate-spin-slow origin-center", className)}
      aria-hidden="true"
    >
      <defs>
        <path
          id="veritas-seal-path"
          d="M60,60 m-43,0 a43,43 0 1,1 86,0 a43,43 0 1,1 -86,0"
        />
      </defs>
      <circle cx="60" cy="60" r="57" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="60"
        cy="60"
        r="33"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="2 4"
      />
      <text fill="currentColor" fontSize="9.5" letterSpacing="2.1" fontWeight="600">
        <textPath href="#veritas-seal-path">
          DETERMINISTIC · EIGHT CHECKS · EVIDENCE FIRST ·
        </textPath>
      </text>
      <text
        x="60"
        y="65"
        textAnchor="middle"
        fill="currentColor"
        fontSize="22"
        fontWeight="600"
        fontFamily="var(--font-display)"
      >
        8/8
      </text>
    </svg>
  );
}
