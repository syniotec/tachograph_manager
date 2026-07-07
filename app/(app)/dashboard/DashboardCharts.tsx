import type { DeadlineStatus, DeadlineType } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { StatusChip, deadlineStatusToVariant } from "@/components/domain/StatusChip";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { deadlineTypeLabel } from "@/lib/deadlines/labels";
import { formatDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/config";

// ── Deadline-compliance donut ──────────────────────────────────────────────
// Hand-rolled SVG (no chart lib): four stroke-dasharray arcs over a track ring.
// The data is just four integers per request, so an inline SVG is lighter than
// pulling Recharts in here and renders fully on the server.
const DONUT = { r: 54, cx: 70, cy: 70, stroke: 16 } as const;
const CIRC = 2 * Math.PI * DONUT.r;

// Legend / arc order, worst-cause-last so the calm green leads the eye. Each
// status maps to a catalog key under dashboard.charts.
const DONUT_SEGMENTS: { key: DeadlineStatus; color: string; labelKey: string }[] = [
  { key: "OK", color: "var(--color-status-ok)", labelKey: "dashboard.charts.fulfilled" },
  { key: "WARNING", color: "var(--color-status-pending)", labelKey: "dashboard.charts.dueSoon" },
  {
    key: "INCOMPLETE",
    color: "var(--color-status-incomplete)",
    labelKey: "dashboard.charts.incomplete",
  },
  { key: "OVERDUE", color: "var(--color-status-overdue)", labelKey: "dashboard.charts.overdue" },
];

export async function DeadlineDonut({
  counts,
}: {
  counts: { ok: number; warning: number; incomplete: number; overdue: number };
}) {
  const t = await getTranslations();
  const values: Record<DeadlineStatus, number> = {
    OK: counts.ok,
    WARNING: counts.warning,
    INCOMPLETE: counts.incomplete,
    OVERDUE: counts.overdue,
  };
  const total = counts.ok + counts.warning + counts.incomplete + counts.overdue;

  const arcLen = (value: number) => (total > 0 ? (value / total) * CIRC : 0);

  // Each arc starts where the previous ones ended: its offset is the summed
  // length of all preceding segments (n = 4, so the inner sum stays cheap and
  // avoids mutating a running accumulator during render).
  const arcs = DONUT_SEGMENTS.map((seg, i) => ({
    ...seg,
    len: arcLen(values[seg.key]),
    offset: DONUT_SEGMENTS.slice(0, i).reduce((sum, s) => sum + arcLen(values[s.key]), 0),
  }));

  return (
    <section className="rounded-xl border border-border bg-background p-4 lg:col-span-4">
      <div className="mb-2 flex items-center gap-1.5">
        <h2 className="text-sm font-semibold">{t("dashboard.charts.compliance")}</h2>
        <InfoTooltip text={t("dashboard.charts.complianceTooltip")} />
      </div>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <svg
            width="140"
            height="140"
            viewBox="0 0 140 140"
            role="img"
            aria-label={t("dashboard.charts.complianceTotal", { total })}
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
                    stroke={arc.color}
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
            <span className="text-2xs text-muted-foreground">{t("dashboard.charts.deadlines")}</span>
          </div>
        </div>
        <ul className="flex flex-col gap-1.5 text-xs">
          {DONUT_SEGMENTS.map((seg) => (
            <li key={seg.key} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: seg.color }}
              />
              {t(seg.labelKey)}
              <span className="ml-auto pl-3 font-medium tabular-nums">{values[seg.key]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ── Trips-per-weekday bars ─────────────────────────────────────────────────
const MAX_BAR_PX = 100; // leaves headroom under the h-32 (128px) track for the value label

export async function WeekdayBars({ counts }: { counts: number[] }) {
  const t = await getTranslations();
  const weekdays = t.raw("dashboard.charts.weekdays") as string[];
  const max = Math.max(1, ...counts); // avoid /0 when the fleet has no sessions yet
  const total = counts.reduce((sum, n) => sum + n, 0);
  const avg = Math.round(total / 7);

  return (
    <section className="rounded-xl border border-border bg-background p-4 lg:col-span-5">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold">{t("dashboard.charts.tripsPerWeekday")}</h2>
          <InfoTooltip text={t("dashboard.charts.tripsPerWeekdayTooltip")} />
        </div>
        <span className="text-2xs text-muted-foreground">
          {t("dashboard.charts.avgPerDay", { avg })}
        </span>
      </div>
      <div className="flex h-32 items-end gap-2">
        {counts.map((value, i) => (
          <div
            key={weekdays[i]}
            className="flex flex-1 flex-col items-center justify-end gap-1"
            title={t("dashboard.charts.tripsValue", { count: value })}
          >
            <span className="text-2xs text-muted-foreground tabular-nums">{value}</span>
            <div
              className="w-full rounded-t bg-jet/85"
              style={{ height: `${Math.round((value / max) * MAX_BAR_PX)}px` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2 text-2xs text-muted-foreground">
        {weekdays.map((d) => (
          <span key={d} className="flex-1 text-center">
            {d}
          </span>
        ))}
      </div>
    </section>
  );
}

// ── Next-card-deadline big-number ──────────────────────────────────────────
export interface NextCardDeadlineInfo {
  dueAt: Date;
  subject: string;
  status: DeadlineStatus;
  daysRemaining: number;
}

function countdownLabel(t: Translate, days: number): string {
  if (days < 0) return t("countdown.daysOverdue", { days: -days });
  if (days === 0) return t("countdown.dueToday");
  return t("countdown.daysLeft", { days });
}

export async function NextCardDeadline({ info }: { info: NextCardDeadlineInfo | null }) {
  const t = await getTranslations();
  return (
    <section className="flex flex-col rounded-xl border border-border bg-background p-4 lg:col-span-3">
      <div className="mb-2 flex items-center gap-1.5">
        <h2 className="text-sm font-semibold">{t("dashboard.charts.nextCardDeadline")}</h2>
        <InfoTooltip text={t("dashboard.charts.nextCardDeadlineTooltip")} />
      </div>
      {info ? (
        <div className="flex flex-1 flex-col justify-center gap-1">
          <span className="text-2xl font-semibold tabular-nums">{formatDate(info.dueAt)}</span>
          <span className="text-sm text-muted-foreground">{info.subject}</span>
          <StatusChip status={deadlineStatusToVariant(info.status)} className="mt-1 w-fit">
            {countdownLabel(t, info.daysRemaining)}
          </StatusChip>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-1">
          <span className="text-sm text-muted-foreground">
            {t("dashboard.charts.noCardDeadline")}
          </span>
          <span className="text-2xs text-muted-foreground">
            {t("dashboard.charts.deadlinesStartHint")}
          </span>
        </div>
      )}
    </section>
  );
}

// ── Overdue / due-soon deadlines split by entity type ──────────────────────
// Two horizontal stacked bars (vehicles, drivers) showing overdue (red) +
// due-soon (amber) counts, each scaled to the larger of the two totals so the
// bars are directly comparable. Derived from the same DeadlineTracker rows the
// donut uses, re-bucketed by which entity a row hangs off (driver-card rows
// carry a driver, the rest carry a vehicle).
export interface EntityDeadlineCounts {
  driver: { overdue: number; warning: number };
  vehicle: { overdue: number; warning: number };
}

const ENTITY_SEGMENTS = [
  { key: "overdue" as const, color: "var(--color-status-overdue)", labelKey: "dashboard.charts.overdue" },
  { key: "warning" as const, color: "var(--color-status-pending)", labelKey: "dashboard.charts.dueSoon" },
];

export async function OverdueByEntity({ counts }: { counts: EntityDeadlineCounts }) {
  const t = await getTranslations();
  const rows = [
    { key: "vehicle", label: t("dashboard.vehicles"), ...counts.vehicle },
    { key: "driver", label: t("dashboard.drivers"), ...counts.driver },
  ];
  const max = Math.max(1, ...rows.map((r) => r.overdue + r.warning));
  const grandTotal = rows.reduce((sum, r) => sum + r.overdue + r.warning, 0);
  const overdueTotal = counts.driver.overdue + counts.vehicle.overdue;

  return (
    <section className="rounded-xl border border-border bg-background p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold">{t("dashboard.charts.byEntity")}</h2>
          <InfoTooltip text={t("dashboard.charts.byEntityTooltip")} />
        </div>
        {grandTotal > 0 && (
          <span className="text-2xs text-muted-foreground">
            {t("dashboard.charts.overdueTotal", { count: overdueTotal })}
          </span>
        )}
      </div>

      {grandTotal === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{t("dashboard.charts.byEntityClear")}</p>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {rows.map((r) => (
              <div key={r.key} className="flex items-center gap-3">
                <span className="w-16 shrink-0 text-xs text-muted-foreground">{r.label}</span>
                <div className="flex h-5 flex-1 items-center overflow-hidden rounded bg-muted">
                  {ENTITY_SEGMENTS.map((seg) =>
                    r[seg.key] > 0 ? (
                      <div
                        key={seg.key}
                        className="h-full"
                        style={{ width: `${(r[seg.key] / max) * 100}%`, backgroundColor: seg.color }}
                        title={`${t(seg.labelKey)}: ${r[seg.key]}`}
                      />
                    ) : null,
                  )}
                </div>
                <span className="w-6 shrink-0 text-right text-sm font-medium tabular-nums">
                  {r.overdue + r.warning}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-4 text-2xs text-muted-foreground">
            {ENTITY_SEGMENTS.map((seg) => (
              <span key={seg.key} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2.5 rounded-sm"
                  style={{ backgroundColor: seg.color }}
                />
                {t(seg.labelKey)}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// ── Upcoming read-outs due ─────────────────────────────────────────────────
// The next N download obligations across the fleet — driver-card downloads and
// vehicle mass-storage downloads — soonest due first (overdue ones surface at
// the top via the countdown chip). Complements NextCardDeadline, which shows
// only the single soonest card; this covers both read-out types together.
export interface UpcomingReadout {
  id: string;
  dueAt: Date;
  subject: string;
  type: DeadlineType;
  status: DeadlineStatus;
  daysRemaining: number;
}

export async function UpcomingReadouts({ items }: { items: UpcomingReadout[] }) {
  const t = await getTranslations();
  return (
    <section className="flex flex-col rounded-xl border border-border bg-background p-4">
      <div className="mb-2 flex items-center gap-1.5">
        <h2 className="text-sm font-semibold">{t("dashboard.charts.upcomingReadouts")}</h2>
        <InfoTooltip text={t("dashboard.charts.upcomingReadoutsTooltip")} />
      </div>
      {items.length === 0 ? (
        <p className="flex flex-1 items-center py-6 text-sm text-muted-foreground">
          {t("dashboard.charts.noReadouts")}
        </p>
      ) : (
        <ul className="-mx-1 flex flex-col">
          {items.map((r) => (
            <li
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-md px-1 py-1.5"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{r.subject}</span>
                <span className="truncate text-2xs text-muted-foreground">
                  {deadlineTypeLabel(t, r.type)} · {formatDate(r.dueAt)}
                </span>
              </span>
              <StatusChip status={deadlineStatusToVariant(r.status)} className="shrink-0">
                {countdownLabel(t, r.daysRemaining)}
              </StatusChip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
