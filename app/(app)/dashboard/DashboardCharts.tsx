import type { DeadlineStatus } from "@prisma/client";
import { StatusChip, deadlineStatusToVariant } from "@/components/domain/StatusChip";
import { formatDate } from "@/lib/format";

// ── Fristen-Erfüllung donut ────────────────────────────────────────────────
// Hand-rolled SVG (no chart lib): four stroke-dasharray arcs over a track ring.
// The data is just four integers per request, so an inline SVG is lighter than
// pulling Recharts in here and renders fully on the server.
const DONUT = { r: 54, cx: 70, cy: 70, stroke: 16 } as const;
const CIRC = 2 * Math.PI * DONUT.r;

// Legend / arc order, worst-cause-last so the calm green leads the eye.
const DONUT_SEGMENTS: { key: DeadlineStatus; color: string; label: string }[] = [
  { key: "OK", color: "var(--color-status-ok)", label: "Erfüllt" },
  { key: "WARNING", color: "var(--color-status-pending)", label: "Bald fällig" },
  { key: "INCOMPLETE", color: "var(--color-status-incomplete)", label: "Unvollständig" },
  { key: "OVERDUE", color: "var(--color-status-overdue)", label: "Überfällig" },
];

export function DeadlineDonut({
  counts,
}: {
  counts: { ok: number; warning: number; incomplete: number; overdue: number };
}) {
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
      <h2 className="mb-2 text-sm font-semibold">Fristen-Erfüllung</h2>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <svg
            width="140"
            height="140"
            viewBox="0 0 140 140"
            role="img"
            aria-label={`Fristen-Erfüllung: ${total} Fristen insgesamt`}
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
            <span className="text-2xs text-muted-foreground">Fristen</span>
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
              {seg.label}
              <span className="ml-auto pl-3 font-medium tabular-nums">{values[seg.key]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ── Fahrten je Wochentag bars ──────────────────────────────────────────────
const WEEKDAY_LABELS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;
const MAX_BAR_PX = 100; // leaves headroom under the h-32 (128px) track for the value label

export function WeekdayBars({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts); // avoid /0 when the fleet has no sessions yet
  const total = counts.reduce((sum, n) => sum + n, 0);
  const avg = Math.round(total / 7);

  return (
    <section className="rounded-xl border border-border bg-background p-4 lg:col-span-5">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Fahrten je Wochentag</h2>
        <span className="text-2xs text-muted-foreground">Ø {avg} / Tag</span>
      </div>
      <div className="flex h-32 items-end gap-2">
        {counts.map((value, i) => (
          <div
            key={WEEKDAY_LABELS[i]}
            className="flex flex-1 flex-col items-center justify-end gap-1"
            title={`${value} Fahrten`}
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
        {WEEKDAY_LABELS.map((d) => (
          <span key={d} className="flex-1 text-center">
            {d}
          </span>
        ))}
      </div>
    </section>
  );
}

// ── Nächste Kartenfrist big-number ─────────────────────────────────────────
export interface NextCardDeadlineInfo {
  dueAt: Date;
  subject: string;
  status: DeadlineStatus;
  daysRemaining: number;
}

function countdownLabel(days: number): string {
  if (days < 0) return `${-days} ${-days === 1 ? "Tag" : "Tage"} überfällig`;
  if (days === 0) return "heute fällig";
  return `noch ${days} ${days === 1 ? "Tag" : "Tage"}`;
}

export function NextCardDeadline({ info }: { info: NextCardDeadlineInfo | null }) {
  return (
    <section className="flex flex-col rounded-xl border border-border bg-background p-4 lg:col-span-3">
      <h2 className="mb-2 text-sm font-semibold">Nächste Kartenfrist</h2>
      {info ? (
        <div className="flex flex-1 flex-col justify-center gap-1">
          <span className="text-2xl font-semibold tabular-nums">{formatDate(info.dueAt)}</span>
          <span className="text-sm text-muted-foreground">{info.subject}</span>
          <StatusChip
            status={deadlineStatusToVariant(info.status)}
            className="mt-1 w-fit"
          >
            {countdownLabel(info.daysRemaining)}
          </StatusChip>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-1">
          <span className="text-sm text-muted-foreground">
            Keine anstehende Fahrerkarten-Frist.
          </span>
          <span className="text-2xs text-muted-foreground">
            Fristen starten, sobald eine Fahrerkarte eingelesen wurde.
          </span>
        </div>
      )}
    </section>
  );
}
