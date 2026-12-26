/**
 * Fixed background layer shared by every page: paper grain, ruled ledger lines,
 * a red margin rule, two slow-drifting color washes and a vertical side note.
 * Purely decorative and pointer-transparent.
 */
export function SiteBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="site-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Paper grain */}
      <div className="bg-grain absolute inset-0 opacity-[0.06] mix-blend-multiply" />

      {/* Ruled ledger lines and faint column guides */}
      <div className="bg-ledger absolute inset-0" />

      {/* Notebook margin rule */}
      <div className="absolute inset-y-0 left-[clamp(16px,4.5vw,64px)] w-px bg-primary/20" />
      <div className="absolute inset-y-0 left-[calc(clamp(16px,4.5vw,64px)+5px)] w-px bg-primary/10" />

      {/* Slow-drifting color washes */}
      <div className="backdrop-wash backdrop-wash-a" />
      <div className="backdrop-wash backdrop-wash-b" />

      {/* Vertical side note, reads bottom to top */}
      <p className="absolute top-1/2 right-5 hidden -translate-y-1/2 [writing-mode:vertical-rl] rotate-180 font-mono text-[10px] tracking-[0.45em] text-foreground/25 uppercase lg:block">
        Evidence · Not guesses · Field ledger · Est. 2026
      </p>
    </div>
  );
}
