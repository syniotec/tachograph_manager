import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { StatusChip, deadlineStatusToVariant } from "@/components/domain/StatusChip";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { getDashboardStats, getSessionWeekdayCounts } from "@/lib/dashboard/queries";
import { daysUntil } from "@/lib/deadlines/compute";
import { deadlineStatusLabel, deadlineTypeLabel } from "@/lib/deadlines/labels";
import { type DeadlineRow, listDeadlines } from "@/lib/deadlines/queries";
import { formatDate, formatTime } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { listSessions } from "@/lib/sessions/queries";
import { cn } from "@/lib/utils";
import {
  DeadlineDonut,
  type NextCardDeadlineInfo,
  NextCardDeadline,
  WeekdayBars,
} from "./DashboardCharts";

// Request-time clock read, isolated from the component body so the countdown
// "now" is captured once per request and passed down as a stable value (keeping
// the purity lint happy and server/client render in agreement).
function requestNow(): Date {
  return new Date();
}

// The soonest upcoming driver-card download is the headline "Nächste Kartenfrist".
// listDeadlines is already sorted soonest-due within a status, but we need the
// chronologically-nearest card across all statuses, so re-pick explicitly.
function nextCardDeadline(deadlines: DeadlineRow[], now: Date): NextCardDeadlineInfo | null {
  const candidates = deadlines
    .filter((d) => d.type === "DRIVER_CARD_DOWNLOAD" && d.nextDueAt)
    .sort((a, b) => a.nextDueAt!.getTime() - b.nextDueAt!.getTime());
  const next = candidates[0];
  if (!next?.nextDueAt) return null;
  return {
    dueAt: next.nextDueAt,
    subject: next.driver ? driverLabel(next.driver) : vehicleLabel(next.vehicle),
    status: next.status,
    daysRemaining: daysUntil(next.nextDueAt, now),
  };
}

type Tone = "overdue" | "pending" | "incomplete" | "neutral";

const TONE_TEXT: Record<Tone, string> = {
  overdue: "text-status-overdue",
  pending: "text-status-pending",
  incomplete: "text-status-incomplete",
  neutral: "text-foreground",
};

// A compliance tile: the number reads in its alert color only when there's
// something to act on, so a clean fleet stays visually calm (zeros are muted).
function Tile({
  label,
  value,
  tone,
  sub,
  href,
}: {
  label: string;
  value: number;
  tone: Tone;
  sub?: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-1 rounded-lg border border-border bg-background p-4 transition-colors hover:bg-muted/40"
    >
      <span className="text-2xs tracking-wide text-muted-foreground uppercase">{label}</span>
      <span
        className={cn(
          "text-2xl font-semibold tabular-nums",
          value > 0 ? TONE_TEXT[tone] : "text-foreground",
        )}
      >
        {value}
      </span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </Link>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-2xs tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value}</span>
    </div>
  );
}

function deadlineSubject(d: DeadlineRow): string {
  if (d.driverId && d.driver) return driverLabel(d.driver);
  return vehicleLabel(d.vehicle);
}

function SectionHeader({
  title,
  href,
  allLabel,
}: {
  title: string;
  href: string;
  allLabel: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <Link
        href={href}
        className="inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground"
      >
        {allLabel}
        <ChevronRight className="size-3.5" strokeWidth={2} />
      </Link>
    </div>
  );
}

export default async function DashboardPage() {
  const t = await getTranslations();
  const companyId = await getSessionCompanyId();

  const [stats, deadlines, recent, weekdayCounts] = await Promise.all([
    getDashboardStats(companyId),
    listDeadlines(companyId),
    listSessions(companyId, 5),
    getSessionWeekdayCounts(companyId),
  ]);

  // listDeadlines is already worst-first; the non-OK rows are exactly what needs
  // a human's attention.
  const attention = deadlines.filter((d) => d.status !== "OK");
  const nextCard = nextCardDeadline(deadlines, requestNow());

  return (
    <>
      <AppHeader title={t("nav.dashboard")} tooltip={t("dashboard.tooltip")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4">
          {/* Compliance tiles */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile
              label={t("dashboard.metricOverdue")}
              value={stats.deadlines.overdue}
              tone="overdue"
              sub={t("dashboard.deadlines")}
              href="/deadlines"
            />
            <Tile
              label={t("dashboard.metricDueSoon")}
              value={stats.deadlines.warning}
              tone="pending"
              sub={t("dashboard.deadlines")}
              href="/deadlines"
            />
            <Tile
              label={t("dashboard.metricIncomplete")}
              value={stats.deadlines.incomplete}
              tone="incomplete"
              sub={t("dashboard.missingData")}
              href="/deadlines"
            />
            <Tile
              label={t("dashboard.metricOverspeed")}
              value={stats.overspeedSessions}
              tone="overdue"
              sub={t("dashboard.ofTrips", { count: stats.sessions })}
              href="/sessions"
            />
          </div>

          {/* Fleet totals strip */}
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-background p-4 sm:grid-cols-4">
            <MiniStat label={t("dashboard.vehicles")} value={stats.vehicles} />
            <MiniStat label={t("dashboard.drivers")} value={stats.drivers} />
            <MiniStat label={t("dashboard.files")} value={stats.files} />
            <MiniStat label={t("dashboard.trips")} value={stats.sessions} />
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <DeadlineDonut counts={stats.deadlines} />
            <WeekdayBars counts={weekdayCounts} />
            <NextCardDeadline info={nextCard} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Attention list */}
            <section className="rounded-lg border border-border bg-background">
              <SectionHeader
                title={t("dashboard.actionNeeded")}
                href="/deadlines"
                allLabel={t("dashboard.all")}
              />
              {attention.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                  {t("dashboard.allCurrent")}
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {attention.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">
                          {deadlineTypeLabel(t, d.type)}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {deadlineSubject(d)}
                          {d.nextDueAt &&
                            ` · ${t("dashboard.dueOn", { date: formatDate(d.nextDueAt) })}`}
                        </span>
                      </span>
                      <StatusChip status={deadlineStatusToVariant(d.status)}>
                        {deadlineStatusLabel(t, d.status)}
                      </StatusChip>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Recent sessions */}
            <section className="rounded-lg border border-border bg-background">
              <SectionHeader
                title={t("dashboard.recentTrips")}
                href="/sessions"
                allLabel={t("dashboard.all")}
              />
              {recent.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                  {t("dashboard.noTrips")}
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {recent.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/sessions/${s.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/40"
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{vehicleLabel(s.vehicle)}</span>
                          <span className="truncate text-xs text-muted-foreground tabular-nums">
                            {formatDate(s.startedAt)} · {formatTime(s.startedAt)}–
                            {formatTime(s.endedAt)}
                          </span>
                        </span>
                        {s.hasOverspeed ? (
                          <StatusChip status="overdue">{t("dashboard.overspeed")}</StatusChip>
                        ) : (
                          <StatusChip status="ok">{t("dashboard.ok")}</StatusChip>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
