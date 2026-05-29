"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import { OVERSPEED_KMH } from "@/lib/ddd/types";

// Above this many points an SVG line gets janky on hover, so we bucket the
// series. Buckets keep the MAX speed in each window — that preserves every
// overspeed peak and the true max, only smoothing the visual density.
const MAX_POINTS = 3000;

interface ChartDatum {
  t: number; // seconds elapsed from the start of the trip
  speed: number; // km/h
  over: number | null; // speed where it exceeds the limit, else null (red overlay)
}

function toSeries(samples: number[]): ChartDatum[] {
  const point = (t: number, v: number): ChartDatum => ({
    t,
    speed: v,
    over: v > OVERSPEED_KMH ? v : null,
  });

  if (samples.length <= MAX_POINTS) {
    return samples.map((v, i) => point(i, v));
  }

  const bucket = Math.ceil(samples.length / MAX_POINTS);
  const out: ChartDatum[] = [];
  for (let i = 0; i < samples.length; i += bucket) {
    let max = 0;
    for (let j = i; j < Math.min(i + bucket, samples.length); j++) {
      if (samples[j] > max) max = samples[j];
    }
    out.push(point(i, max));
  }
  return out;
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function SpeedTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload as ChartDatum;
  const over = d.speed > OVERSPEED_KMH;
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-sm">
      <div className="text-muted-foreground tabular-nums">{formatElapsed(d.t)}</div>
      <div
        className={
          over ? "font-semibold text-status-overdue tabular-nums" : "font-semibold tabular-nums"
        }
      >
        {d.speed} km/h
      </div>
    </div>
  );
}

export function SpeedChart({ samples }: { samples: number[] }) {
  const data = toSeries(samples);
  const peak = samples.reduce((m, v) => (v > m ? v : m), 0);
  // Headroom above the peak so the limit line + its label sit clear of the top.
  const yMax = Math.max(100, Math.ceil((peak + 10) / 10) * 10);

  return (
    <ResponsiveContainer width="100%" height={340}>
      <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
        <defs>
          <linearGradient id="speedFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--sam-jet)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--sam-jet)" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="t"
          type="number"
          domain={[0, "dataMax"]}
          tickFormatter={formatElapsed}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
          minTickGap={48}
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
        />
        <YAxis
          domain={[0, yMax]}
          width={48}
          tickLine={false}
          axisLine={false}
          unit=" km/h"
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
        />
        <Tooltip content={SpeedTooltip} cursor={{ stroke: "var(--border)" }} />

        <ReferenceLine
          y={OVERSPEED_KMH}
          stroke="var(--sam-amber)"
          strokeDasharray="4 4"
          label={{
            value: `Limit ${OVERSPEED_KMH} km/h`,
            position: "insideTopRight",
            fill: "var(--sam-amber)",
            fontSize: 11,
          }}
        />

        <Area
          type="monotone"
          dataKey="speed"
          stroke="var(--sam-jet)"
          strokeWidth={1.5}
          fill="url(#speedFill)"
          dot={false}
          isAnimationActive={false}
        />
        {/* Red overlay: the overspeed seconds (null elsewhere, breaks the line).
            Dots make isolated single-second exceedances visible — a sustained
            run shows as a red line, a brief touch as a red dot. */}
        <Line
          type="monotone"
          dataKey="over"
          stroke="var(--sam-red)"
          strokeWidth={2.5}
          dot={{ r: 2, fill: "var(--sam-red)", strokeWidth: 0 }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
