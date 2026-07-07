import type { LiableParty, ViolationSeverity } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { formatEur } from "@/lib/format";
import { liablePartyLabel, SEVERITY_CODE, severityLabel } from "@/lib/violations/labels";
import { cn } from "@/lib/utils";

// Modern ordinal ramp for the severity charts: a cool → warm gradient
// (light sky → indigo → violet → deep magenta) that reads as escalation without
// the dated traffic-light look. Deliberately distinct from the StatusChip
// variants (which collapse VSI + MSI to a single red) so all four EU-561
// categories stay visually separable inside a stacked bar.
export const SEVERITY_ORDER: ViolationSeverity[] = [
  "MINOR",
  "SERIOUS",
  "VERY_SERIOUS",
  "MOST_SERIOUS",
];

const SEVERITY_FILL: Record<ViolationSeverity, string> = {
  MINOR: "#7dd3fc", // light sky — calmest, recedes
  SERIOUS: "#818cf8", // indigo
  VERY_SERIOUS: "#a855f7", // violet
  MOST_SERIOUS: "#db2777", // deep magenta — most urgent, pops
};

export type SeverityCounts = Record<ViolationSeverity, number>;

// A generic labelled row for the stacked-bar charts (by type / top offenders).
export interface SeverityBar {
  label: string;
  total: number;
  bySeverity: SeverityCounts;
}

// One week of the trend, oldest → newest.
export interface WeekBucket {
  label: string; // short axis label (e.g. "14.4.")
  fullLabel: string; // tooltip label (full week-start date)
  total: number;
  bySeverity: SeverityCounts;
}

// ── Severity donut ──────────────────────────────────────────────────────────
// Hand-rolled SVG (no chart lib), matching the dashboard's compliance donut:
// four stroke-dasharray arcs over a track ring, worst-cause-last.
const DONUT = { r: 54, cx: 70, cy: 70, stroke: 16 } as const;
const CIRC = 2 * Math.PI * DONUT.r;

export async function SeverityDonut({
  counts,
  className,
}: {
  counts: SeverityCounts;
  className?: string;
}) {
  const t = await getTranslations();
  const total = SEVERITY_ORDER.reduce((sum, key) => sum + counts[key], 0);
  const arcLen = (value: number) => (total > 0 ? (value / total) * CIRC : 0);
  const arcs = SEVERITY_ORDER.map((key, i) => ({
    key,
    len: arcLen(counts[key]),
    offset: SEVERITY_ORDER.slice(0, i).reduce((sum, k) => sum + arcLen(counts[k]), 0),
  }));

  return (
    <section className={cn("rounded-xl border border-border bg-background p-4", className)}>
      <div className="mb-3 flex items-center gap-1.5">
        <h2 className="text-sm font-semibold">{t("violations.charts.bySeverity")}</h2>
        <InfoTooltip text={t("violations.severityTooltip")} />
      </div>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <svg
            width="140"
            height="140"
            viewBox="0 0 140 140"
            role="img"
            aria-label={t("violations.charts.severityTotal", { total })}
          >
            <circle
              cx={DONUT.cx}
              cy={DONUT.cy}
              r={DONUT.r}
              fill="none"
              stroke="var(--color-muted)"
              strokeWidth={DONUT.stroke}
            />
            {arcs.map(
              (arc) =>
                arc.len > 0 && (
                  <circle
                    key={arc.key}
                    cx={DONUT.cx}
                    cy={DONUT.cy}
                    r={DONUT.r}
                    fill="none"
                    stroke={SEVERITY_FILL[arc.key]}
                    strokeWidth={DONUT.stroke}
                    strokeDasharray={`${arc.len.toFixed(2)} ${(CIRC - arc.len).toFixed(2)}`}
                    strokeDashoffset={(-arc.offset).toFixed(2)}
                    transform={`rotate(-90 ${DONUT.cx} ${DONUT.cy})`}
                  />
                ),
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tabular-nums">{total}</span>
            <span className="text-2xs text-muted-foreground">
              {t("violations.charts.violationsLabel")}
            </span>
          </div>
        </div>
        <ul className="flex flex-1 flex-col gap-1.5 text-xs">
          {SEVERITY_ORDER.map((key) => (
            <li key={key} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: SEVERITY_FILL[key] }}
              />
              {severityLabel(t, key)}
              <span className="text-2xs text-muted-foreground">{SEVERITY_CODE[key]}</span>
              <span className="ml-auto pl-3 font-medium tabular-nums">{counts[key]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ── Violations over time (weekly stacked trend) ─────────────────────────────
const TREND_MAX_PX = 104; // headroom under the h-32 (128px) track for the count label

export async function ViolationsOverTime({
  weeks,
  className,
}: {
  weeks: WeekBucket[];
  className?: string;
}) {
  const t = await getTranslations();
  const max = Math.max(1, ...weeks.map((w) => w.total));
  const total = weeks.reduce((sum, w) => sum + w.total, 0);
  const avg = Math.round(total / Math.max(1, weeks.length));
  // Top → bottom stack so the calm MINOR band sits at the base of each column.
  const stackOrder = [...SEVERITY_ORDER].reverse();

  return (
    <section className={cn("rounded-xl border border-border bg-background p-4", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold">{t("violations.charts.overTime")}</h2>
          <InfoTooltip text={t("violations.charts.overTimeTooltip")} />
        </div>
        <span className="text-2xs text-muted-foreground">
          {t("violations.charts.perWeekAvg", { avg })}
        </span>
      </div>
      <div className="flex h-32 items-end gap-1.5">
        {weeks.map((w) => (
          <div
            key={w.fullLabel}
            className="flex flex-1 flex-col items-center justify-end gap-1"
            title={t("violations.charts.weekTooltip", { date: w.fullLabel, count: w.total })}
          >
            <span className="text-2xs text-muted-foreground tabular-nums">{w.total || ""}</span>
            <div
              className="flex w-full flex-col overflow-hidden rounded-t"
              style={{ height: `${Math.round((w.total / max) * TREND_MAX_PX)}px` }}
            >
              {stackOrder.map(
                (key) =>
                  w.bySeverity[key] > 0 && (
                    <div
                      key={key}
                      style={{ flexGrow: w.bySeverity[key], backgroundColor: SEVERITY_FILL[key] }}
                    />
                  ),
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5 text-2xs text-muted-foreground">
        {weeks.map((w, i) => (
          <span key={w.fullLabel} className="flex-1 text-center tabular-nums">
            {i % 2 === 0 ? w.label : ""}
          </span>
        ))}
      </div>
    </section>
  );
}

// ── Generic stacked-severity bars (by type · top drivers · top vehicles) ────
export async function SeverityBars({
  title,
  tooltip,
  bars,
  footnote,
  emptyLabel,
  className,
}: {
  title: string;
  tooltip?: string;
  bars: SeverityBar[];
  footnote?: string;
  emptyLabel?: string;
  className?: string;
}) {
  const max = Math.max(1, ...bars.map((b) => b.total));

  return (
    <section className={cn("rounded-xl border border-border bg-background p-4", className)}>
      {tooltip ? (
        <div className="mb-3 flex items-center gap-1.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          <InfoTooltip text={tooltip} />
        </div>
      ) : (
        <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      )}
      {bars.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {bars.map((bar) => (
            <div key={bar.label} className="flex items-center gap-3">
              <span className="w-24 shrink-0 truncate text-xs font-medium" title={bar.label}>
                {bar.label}
              </span>
              <div className="h-5 flex-1 overflow-hidden rounded bg-muted">
                <div
                  className="flex h-full overflow-hidden rounded"
                  style={{ width: `${(bar.total / max) * 100}%` }}
                >
                  {SEVERITY_ORDER.map(
                    (key) =>
                      bar.bySeverity[key] > 0 && (
                        <div
                          key={key}
                          style={{
                            flexGrow: bar.bySeverity[key],
                            backgroundColor: SEVERITY_FILL[key],
                          }}
                        />
                      ),
                  )}
                </div>
              </div>
              <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums">
                {bar.total}
              </span>
            </div>
          ))}
        </div>
      )}
      {footnote && <p className="mt-4 text-2xs text-muted-foreground">{footnote}</p>}
    </section>
  );
}

// ── Fines by liable party ────────────────────────────────────────────────────
// Sums the guide-value Bußgeld per liable party (driver / operator). A distinct
// per-party colour, not the severity ramp — this bar measures euros, not counts.
// Sets up the weekly fines-by-party report (backlog item 13).
const PARTY_FILL: Record<LiableParty, string> = {
  DRIVER: "#818cf8", // indigo
  COMPANY: "#db2777", // magenta
  WORKING_TIME: "#7dd3fc", // sky
};

export interface PartyFine {
  party: LiableParty;
  count: number;
  fineSum: number;
}

export async function FinesByParty({
  parties,
  className,
}: {
  parties: PartyFine[];
  className?: string;
}) {
  const t = await getTranslations();
  const max = Math.max(1, ...parties.map((p) => p.fineSum));

  return (
    <section className={cn("rounded-xl border border-border bg-background p-4", className)}>
      <div className="mb-3 flex items-center gap-1.5">
        <h2 className="text-sm font-semibold">{t("violations.charts.byParty")}</h2>
        <InfoTooltip text={t("violations.charts.byPartyTooltip")} />
      </div>
      <div className="flex flex-col gap-2.5">
        {parties.map((p) => (
          <div key={p.party} className="flex items-center gap-3">
            <span className="w-28 shrink-0 truncate text-xs font-medium">
              {liablePartyLabel(t, p.party)}
            </span>
            <div className="h-5 flex-1 overflow-hidden rounded bg-muted">
              <div
                className="h-full rounded"
                style={{ width: `${(p.fineSum / max) * 100}%`, backgroundColor: PARTY_FILL[p.party] }}
              />
            </div>
            <span className="w-24 shrink-0 text-right text-xs font-semibold tabular-nums">
              {formatEur(p.fineSum)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
