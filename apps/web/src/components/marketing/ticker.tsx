const words = ["Test", "Diagnose", "Improve", "Verify"];

function TickerGroup() {
  return (
    <div className="ticker-group">
      {[0, 1].map((pass) =>
        words.map((word, index) => (
          <span key={`${pass}-${word}`} className="flex items-center gap-2.5">
            <span className="text-primary" aria-hidden="true">
              ✳
            </span>
            <span className="font-mono text-[11px] tracking-[0.28em] text-foreground/80 uppercase">
              {String(index + 1).padStart(2, "0")} {word}
            </span>
          </span>
        )),
      )}
    </div>
  );
}

/**
 * Decorative ticker strip. The track holds two identical groups and moves by
 * 50%, so the loop is seamless. Hover or focus pauses it; reduced motion stops
 * it and lets the strip scroll.
 */
export function Ticker() {
  return (
    <div
      className="ticker border-y-2 border-foreground/80 bg-surface py-3"
      aria-hidden="true"
    >
      <div className="ticker-track">
        <TickerGroup />
        <TickerGroup />
      </div>
    </div>
  );
}
