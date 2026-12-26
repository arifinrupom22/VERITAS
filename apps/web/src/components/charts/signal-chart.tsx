"use client";

import { Area, AreaChart, ResponsiveContainer } from "recharts";

import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

/**
 * Abstract evaluation signal used as a decorative illustration.
 * Values come from a fixed formula, not from real data.
 */
const signal = Array.from({ length: 28 }, (_, step) => ({
  step,
  baseline: 46 + Math.sin(step / 3.2) * 5,
  signal:
    36 +
    step * 1.2 +
    Math.sin(step / 1.9) * 7 +
    Math.cos(step / 4.3) * 4 +
    (step > 17 ? Math.sin(step * 1.4) * 4 : 0),
}));

export function SignalChart() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div className="h-44 w-full" aria-hidden="true">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 520, height: 176 }}
      >
        <AreaChart data={signal} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="veritas-signal-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F5E54" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#1F5E54" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="baseline"
            stroke="#CBBFA9"
            strokeWidth={1}
            strokeDasharray="4 6"
            fill="none"
            isAnimationActive={false}
            dot={false}
          />
          <Area
            type="monotone"
            dataKey="signal"
            stroke="#1F5E54"
            strokeWidth={2}
            fill="url(#veritas-signal-fill)"
            isAnimationActive={!reducedMotion}
            animationDuration={900}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
