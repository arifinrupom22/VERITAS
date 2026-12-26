"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";
import type { CategoryAverage, TrendPoint } from "@/lib/evaluations/types";

/* Colors mirror the chart tokens in globals.css ("field ledger" edition). */
const COLOR_PRIMARY = "#B23A22";
const COLOR_ACCENT = "#1F5E54";
const COLOR_SUCCESS = "#1F7A4A";
const COLOR_DANGER = "#A6281C";
const COLOR_GRID = "#D8CDB9";
const COLOR_AXIS = "#6B6252";

const tooltipStyle = {
  backgroundColor: "#FBF8F1",
  border: "1px solid #CBBFA9",
  borderRadius: "0.4rem",
  fontSize: "12px",
  color: "#1A1712",
  boxShadow: "3px 3px 0 0 rgb(26 23 18 / 0.14)",
} as const;

const axisTick = { fill: COLOR_AXIS, fontSize: 11 } as const;

/** Score of each recorded run (oldest to newest). Data comes from the API summary. */
export function QualityTrendChart({ data }: { data: TrendPoint[] }) {
  const reducedMotion = usePrefersReducedMotion();
  const first = data[0]?.score ?? 0;
  const latest = data[data.length - 1]?.score ?? 0;
  const label =
    data.length === 0
      ? "No evaluation runs recorded."
      : `Score of the latest ${data.length} recorded runs, from ${first} to ${latest}.`;

  return (
    <div role="img" aria-label={label} className="h-64 w-full">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 560, height: 256 }}
      >
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="veritas-quality-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLOR_ACCENT} stopOpacity={0.28} />
              <stop offset="100%" stopColor={COLOR_ACCENT} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={COLOR_GRID} strokeDasharray="3 6" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} />
          <YAxis domain={[0, 100]} tick={axisTick} tickLine={false} axisLine={false} width={40} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: COLOR_AXIS }}
            formatter={(value) => [`${String(value)} / 100`, "Score"]}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke={COLOR_ACCENT}
            strokeWidth={2}
            fill="url(#veritas-quality-fill)"
            dot={{ r: 3, fill: COLOR_ACCENT, strokeWidth: 0 }}
            activeDot={{ r: 4 }}
            isAnimationActive={!reducedMotion}
            animationDuration={800}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Pass/fail split of all recorded checks. */
export function PassFailChart({ passed, failed }: { passed: number; failed: number }) {
  const reducedMotion = usePrefersReducedMotion();
  const data = [
    { name: "Passed", value: passed, color: COLOR_SUCCESS },
    { name: "Failed", value: failed, color: COLOR_DANGER },
  ];

  return (
    <div className="space-y-4">
      <div
        role="img"
        aria-label={`Recorded check results: ${passed} passed and ${failed} failed.`}
        className="mx-auto h-44 w-full max-w-xs"
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 260, height: 176 }}
        >
          <PieChart>
            <Tooltip contentStyle={tooltipStyle} formatter={(value) => String(value)} />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={48}
              outerRadius={72}
              paddingAngle={3}
              stroke="none"
              isAnimationActive={!reducedMotion}
              animationDuration={800}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
        {data.map((entry) => (
          <li key={entry.name} className="flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            <span className="text-foreground">{entry.name}</span>
            <span className="font-mono">{entry.value.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Average score per evaluation category across all recorded runs. */
export function CategoryPerformanceChart({ data }: { data: CategoryAverage[] }) {
  const reducedMotion = usePrefersReducedMotion();
  const label =
    data.length === 0
      ? "No category scores recorded."
      : `Category scores: ${data.map((item) => `${item.category} ${item.score}`).join(", ")}.`;

  return (
    <div role="img" aria-label={label} className="h-72 w-full">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 288 }}
      >
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={COLOR_GRID} strokeDasharray="3 6" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="category"
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            width={92}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: COLOR_AXIS }}
            formatter={(value) => [`${String(value)} / 100`, "Average score"]}
          />
          <Bar
            dataKey="score"
            fill={COLOR_PRIMARY}
            radius={[0, 6, 6, 0]}
            barSize={16}
            isAnimationActive={!reducedMotion}
            animationDuration={800}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
