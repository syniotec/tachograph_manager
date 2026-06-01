"use client";

import { Calendar, ChevronRight, Copy, Search, Truck, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/domain/EmptyState";
import { StatusChip } from "@/components/domain/StatusChip";
import { buttonVariants } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { MS_PER_DAY } from "@/lib/deadlines/compute";
import { formatDate, formatDuration, formatTime } from "@/lib/format";
import type { Translate } from "@/lib/i18n/config";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import type { SessionListItem } from "@/lib/sessions/queries";
import { cn } from "@/lib/utils";

const ROW =
  "grid grid-cols-[6.5rem_5.5rem_minmax(8rem,1fr)_8.5rem_6rem_4.5rem_4.5rem_8.5rem_2rem] items-center gap-3 px-4";

type StatusFilter = "all" | "overspeed" | "ok";
type DateRange = "all" | "7" | "30";

const DATE_RANGE_DAYS: Record<Exclude<DateRange, "all">, number> = { "7": 7, "30": 30 };

function StubBadge({ t }: { t: Translate }) {
  return (
    <span
      title={t("sessions.stubTooltip")}
      className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete"
    >
      {t("sessions.stubShort")}
    </span>
  );
}

// Time-overlap with another imported file → the session may be a re-import. The
// flag is computed at ingest (lib/ingest), so this is a real signal, not a guess.
function OverlapBadge({ t }: { t: Translate }) {
  return (
    <StatusChip status="incomplete" dot={false} title={t("sessions.overlapLabel")}>
      <Copy className="size-3" strokeWidth={2} /> {t("sessions.overlapShort")}
    </StatusChip>
  );
}

function StatusCell({ session, t }: { session: SessionListItem; t: Translate }) {
  return (
    <>
      {session.hasOverspeed ? (
        <StatusChip status="overdue">{t("sessions.overspeed")}</StatusChip>
      ) : (
        <StatusChip status="ok">{t("sessions.ok")}</StatusChip>
      )}
      {session.isProbableDuplicate && <OverlapBadge t={t} />}
    </>
  );
}

export function SessionsView({
  sessions,
  nowMs,
}: {
  sessions: SessionListItem[];
  nowMs: number;
}) {
  const t = useTranslations();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [vehicleFilter, setVehicleFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [query, setQuery] = useState("");

  // Distinct vehicles present in the data drive the dropdown — no fabricated options.
  const vehicles = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      const label = vehicleLabel(s.vehicle);
      if (label !== "—") set.add(label);
    }
    return [...set].sort((a, b) => a.localeCompare(b, "de"));
  }, [sessions]);

  const counts = useMemo(
    () => ({
      all: sessions.length,
      overspeed: sessions.filter((s) => s.hasOverspeed).length,
      ok: sessions.filter((s) => !s.hasOverspeed).length,
    }),
    [sessions],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cutoff =
      dateRange === "all" ? null : nowMs - DATE_RANGE_DAYS[dateRange] * MS_PER_DAY;
    return sessions.filter((s) => {
      if (statusFilter === "overspeed" && !s.hasOverspeed) return false;
      if (statusFilter === "ok" && s.hasOverspeed) return false;
      if (vehicleFilter !== "all" && vehicleLabel(s.vehicle) !== vehicleFilter) return false;
      if (cutoff !== null && s.startedAt.getTime() < cutoff) return false;
      if (q) {
        const haystack = `${vehicleLabel(s.vehicle)} ${driverLabel(s.driver)}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [sessions, statusFilter, vehicleFilter, dateRange, query, nowMs]);

  const filteredOverspeed = useMemo(
    () => filtered.filter((s) => s.hasOverspeed).length,
    [filtered],
  );

  function reset() {
    setStatusFilter("all");
    setVehicleFilter("all");
    setDateRange("all");
    setQuery("");
  }

  const pills: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: t("sessions.filterAll"), count: counts.all },
    { key: "overspeed", label: t("sessions.filterOverspeed"), count: counts.overspeed },
    { key: "ok", label: t("sessions.filterOk"), count: counts.ok },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar: search · status segments · vehicle · date range · summary */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("sessions.searchPlaceholder")}
            aria-label={t("sessions.searchAria")}
            className="h-8 w-full rounded-lg border border-border bg-background pr-3 pl-8 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-56"
          />
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
          {pills.map((p) => {
            const active = statusFilter === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setStatusFilter(p.key)}
                aria-pressed={active}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors",
                  active ? "bg-ink text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
                <span className={cn("tabular-nums", active && "opacity-70")}>{p.count}</span>
              </button>
            );
          })}
        </div>

        <InfoTooltip text={t("sessions.overspeedTooltip")} />

        {vehicles.length > 1 && (
          <div className="relative">
            <Truck
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={2}
            />
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              aria-label={t("sessions.filterByVehicle")}
              className="h-8 cursor-pointer rounded-lg border border-border bg-background pr-7 pl-8 text-xs font-medium outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">{t("sessions.allVehicles")}</option>
              {vehicles.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="relative">
          <Calendar
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2}
          />
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRange)}
            aria-label={t("sessions.filterByPeriod")}
            className="h-8 cursor-pointer rounded-lg border border-border bg-background pr-7 pl-8 text-xs font-medium outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">{t("sessions.allPeriods")}</option>
            <option value="7">{t("sessions.last7Days")}</option>
            <option value="30">{t("sessions.last30Days")}</option>
          </select>
        </div>

        <span className="ml-auto text-xs text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">{filtered.length}</span>{" "}
          {t("sessions.summaryTrips")}
          {filteredOverspeed > 0 && (
            <>
              {" · "}
              <span className="font-medium text-status-overdue tabular-nums">
                {filteredOverspeed}
              </span>{" "}
              {t("sessions.summaryOverspeed")}
            </>
          )}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title={t("sessions.noResultsTitle")}
          description={t("sessions.noResultsDescription")}
          action={
            <button
              type="button"
              onClick={reset}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <X className="size-3.5" />
              {t("sessions.clearFilters")}
            </button>
          }
          className="mx-auto max-w-xl"
        />
      ) : (
        <>
          {/* Mobile / tablet: stacked cards so no column gets scrolled off-screen */}
          <ul className="flex flex-col gap-2 lg:hidden">
            {filtered.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/sessions/${s.id}`}
                  className="flex flex-col gap-1 rounded-lg border border-border bg-background p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate font-medium">{vehicleLabel(s.vehicle)}</span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <StatusCell session={s} t={t} />
                    </span>
                  </div>
                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="truncate">{driverLabel(s.driver)}</span>
                    {s.driver?.isStub && <StubBadge t={t} />}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
                    <span>{formatDate(s.startedAt)}</span>
                    <span>
                      {formatTime(s.startedAt)}–{formatTime(s.endedAt)}
                    </span>
                    <span>{formatDuration(t, s.durationSec)}</span>
                    <span>Ø {Math.round(s.avgSpeedKmh)}</span>
                    <span
                      className={cn(
                        "font-medium",
                        s.hasOverspeed ? "text-status-overdue" : "text-foreground",
                      )}
                    >
                      {t("sessions.colMax")} {s.maxSpeedKmh}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop: dense table */}
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-background lg:block">
            <div
              className={`${ROW} h-9 min-w-[58rem] border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
            >
              <span>{t("sessions.colDate")}</span>
              <span>{t("sessions.colVehicle")}</span>
              <span>{t("sessions.colDriver")}</span>
              <span>{t("sessions.colPeriod")}</span>
              <span>{t("sessions.colDuration")}</span>
              <span className="text-right">{t("sessions.colAvg")}</span>
              <span className="text-right">{t("sessions.colMax")}</span>
              <span>{t("sessions.colStatus")}</span>
              <span className="sr-only">{t("sessions.colOpen")}</span>
            </div>

            <ul className="divide-y divide-border">
              {filtered.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/sessions/${s.id}`}
                    className={`${ROW} group min-h-12 min-w-[58rem] py-2 text-sm transition-colors hover:bg-muted/40`}
                  >
                    <span className="tabular-nums">{formatDate(s.startedAt)}</span>
                    <span className="truncate font-medium">{vehicleLabel(s.vehicle)}</span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate">{driverLabel(s.driver)}</span>
                      {s.driver?.isStub && <StubBadge t={t} />}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatTime(s.startedAt)}–{formatTime(s.endedAt)}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatDuration(t, s.durationSec)}
                    </span>
                    <span className="text-right tabular-nums">{Math.round(s.avgSpeedKmh)}</span>
                    <span
                      className={cn(
                        "text-right font-medium tabular-nums",
                        s.hasOverspeed && "text-status-overdue",
                      )}
                    >
                      {s.maxSpeedKmh}
                    </span>
                    <span className="flex flex-col items-start gap-1">
                      <StatusCell session={s} t={t} />
                    </span>
                    <span className="flex justify-end text-muted-foreground transition-colors group-hover:text-foreground">
                      <ChevronRight className="size-4" strokeWidth={2} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
