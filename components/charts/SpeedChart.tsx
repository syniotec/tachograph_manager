"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  Area,
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import { OVERSPEED_KMH } from "@/lib/ddd/types";
import type { OverspeedRun } from "@/lib/sessions/overspeed";

// Media-query subscription via useSyncExternalStore — no effect, so no
// set-state-in-effect churn, and it reads the live value on every render. SSR
// falls back to the desktop layout, then hydrates to the real viewport.
function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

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

export function SpeedChart({
  samples,
  runs = [],
}: {
  samples: number[];
  runs?: OverspeedRun[];
}) {
  const data = toSeries(samples);
  const peak = samples.reduce((m, v) => (v > m ? v : m), 0);
  // Headroom above the peak so the limit line + its label sit clear of the top.
  const yMax = Math.max(100, Math.ceil((peak + 10) / 10) * 10);

  // Phone-sized layout: a shorter chart that doesn't dominate the scroll, tighter
  // axes, and no drag-to-zoom brush (the travellers are too small for touch).
  const isMobile = useMediaQuery("(max-width: 640px)");
  const tickFontSize = isMobile ? 9 : 11;

  return (
    <ResponsiveContainer width="100%" height={isMobile ? 240 : 380}>
      <ComposedChart
        data={data}
        margin={{ top: 8, right: isMobile ? 6 : 12, bottom: 4, left: isMobile ? 0 : -8 }}
      >
        <defs>
          <linearGradient id="speedFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--sam-jet)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--sam-jet)" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />

        {/* Red wash behind each overspeed run — drawn before the series so the
            line/area paint on top. */}
        {runs.map((r) => (
          <ReferenceArea
            key={r.startSec}
            x1={r.startSec}
            x2={r.endSec}
            fill="var(--sam-red)"
            fillOpacity={0.06}
            ifOverflow="hidden"
          />
        ))}

        <XAxis
          dataKey="t"
          type="number"
          domain={[0, "dataMax"]}
          tickFormatter={formatElapsed}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
          minTickGap={isMobile ? 64 : 48}
          tick={{ fill: "var(--muted-foreground)", fontSize: tickFontSize }}
        />
        <YAxis
          domain={[0, yMax]}
          width={isMobile ? 38 : 48}
          tickLine={false}
          axisLine={false}
          unit={isMobile ? "" : " km/h"}
          tick={{ fill: "var(--muted-foreground)", fontSize: tickFontSize }}
        />
        <Tooltip content={SpeedTooltip} cursor={{ stroke: "var(--border)" }} />

        <ReferenceLine
          y={OVERSPEED_KMH}
          stroke="var(--sam-amber)"
          strokeDasharray="4 4"
          label={{
            value: isMobile ? `Limit ${OVERSPEED_KMH}` : `Limit ${OVERSPEED_KMH} km/h`,
            position: "insideTopRight",
            fill: "var(--sam-amber)",
            fontSize: tickFontSize,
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

        {/* Drag the handles to zoom into a window — useful on hour-long 1 Hz
            traces, but the travellers are too fiddly for touch, so it's
            desktop/tablet only. */}
        {!isMobile && (
          <Brush
            dataKey="t"
            height={26}
            travellerWidth={8}
            stroke="var(--sam-silver)"
            fill="var(--muted)"
            tickFormatter={formatElapsed}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
