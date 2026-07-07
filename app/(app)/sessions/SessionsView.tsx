"use client";

import { Calendar, ChevronRight, Copy, Search, Truck, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

type StatusFilter = "all" | "overspeed" | "ok";
type DateRange = "all" | "7" | "30";

const DATE_RANGE_DAYS: Record<Exclude<DateRange, "all">, number> = { "7": 7, "30": 30 };

const DASH = "—";
const dash = (v: string | null | undefined): string => (v && v.trim() ? v : DASH);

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

// One header/body column. `group` marks the first column of a header band, which
// gets the vertical group divider; `align` drives numeric right-alignment.
type Align = "left" | "right";

// A single "label: value" pair in the mobile card's secondary grid.
function MetaField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-2xs tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className="truncate tabular-nums" title={value}>
        {value}
      </span>
    </div>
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
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [vehicleFilter, setVehicleFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [query, setQuery] = useState("");

  // Distinct vehicles present in the data drive the dropdown — no fabricated options.
  const vehicles = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      const label = vehicleLabel(s.vehicle);
      if (label !== DASH) set.add(label);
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
        // Search spans every text-bearing column so the dense table stays findable.
        const haystack = [
          vehicleLabel(s.vehicle),
          driverLabel(s.driver),
          s.vehicle?.manufacturer,
          s.vehicle?.vin,
          s.vehicle?.vuSerial,
          s.driver?.cardNumber,
          s.sourceName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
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

  // Column model — drives both header tiers and the body so widths never drift.
  // `group` names the header band a column starts (undefined = continues the band).
  const columns: {
    key: string;
    label: string;
    align: Align;
    group?: string;
  }[] = [
    { key: "date", label: t("sessions.colDate"), align: "left", group: "groupTrip" },
    { key: "period", label: t("sessions.colPeriod"), align: "left" },
    { key: "duration", label: t("sessions.colDuration"), align: "left" },
    { key: "vehicle", label: t("sessions.colVehicle"), align: "left", group: "groupVehicle" },
    { key: "manufacturer", label: t("sessions.colManufacturer"), align: "left" },
    { key: "vin", label: t("sessions.colVin"), align: "left" },
    { key: "device", label: t("sessions.colDevice"), align: "left" },
    { key: "driver", label: t("sessions.colDriver"), align: "left", group: "groupDriver" },
    { key: "card", label: t("sessions.colCard"), align: "left" },
    { key: "avg", label: t("sessions.colAvg"), align: "right", group: "groupSpeed" },
    { key: "max", label: t("sessions.colMax"), align: "right" },
    { key: "samples", label: t("sessions.colSamples"), align: "right" },
    { key: "status", label: t("sessions.colStatus"), align: "left", group: "groupStatus" },
    { key: "source", label: t("sessions.colSource"), align: "left", group: "groupSource" },
    { key: "open", label: t("sessions.colOpen"), align: "right", group: "groupAction" },
  ];

  // Collapse the per-column groups into contiguous header bands (label + span).
  const bands: { label: string; span: number }[] = [];
  for (const col of columns) {
    if (col.group) bands.push({ label: t(`sessions.${col.group}`), span: 1 });
    else bands[bands.length - 1].span += 1;
  }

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
          {/* Mobile / tablet: stacked cards — every column is surfaced (the summary
              line + a labelled secondary grid) so nothing is lost off the table. */}
          <ul className="flex flex-col gap-2 lg:hidden">
            {filtered.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/sessions/${s.id}`}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex flex-col gap-1">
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
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-border pt-2 text-xs sm:grid-cols-3">
                    <MetaField label={t("sessions.colManufacturer")} value={dash(s.vehicle?.manufacturer)} />
                    <MetaField label={t("sessions.colVin")} value={dash(s.vehicle?.vin)} />
                    <MetaField label={t("sessions.colDevice")} value={dash(s.vehicle?.vuSerial)} />
                    <MetaField label={t("sessions.colCard")} value={dash(s.driver?.cardNumber)} />
                    <MetaField label={t("sessions.colSamples")} value={String(s.sampleCount)} />
                    <MetaField label={t("sessions.colSource")} value={s.sourceName} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop: dense, lossless table with two-tier grouped headers
              (modelled on the SAM "equipment database" layout). Rows navigate to
              the session detail; horizontal scroll keeps every column present. */}
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-background lg:block">
            <table className="w-full min-w-[76rem] border-collapse text-sm">
              <thead>
                {/* Tier 1 — category bands spanning their sub-columns. */}
                <tr className="bg-muted/60 text-2xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {bands.map((b, i) => (
                    <th
                      key={b.label + i}
                      colSpan={b.span}
                      className={cn(
                        "h-7 px-3 text-left font-semibold",
                        i > 0 && "border-l border-border",
                      )}
                    >
                      {b.label}
                    </th>
                  ))}
                </tr>
                {/* Tier 2 — individual columns. */}
                <tr className="bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase">
                  {columns.map((c) => (
                    <th
                      key={c.key}
                      className={cn(
                        "h-8 border-b border-border px-3 font-medium whitespace-nowrap",
                        c.align === "right" ? "text-right" : "text-left",
                        c.group && "border-l border-border",
                      )}
                    >
                      {c.key === "open" ? <span className="sr-only">{c.label}</span> : c.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filtered.map((s) => {
                  const href = `/sessions/${s.id}`;
                  return (
                    <tr
                      key={s.id}
                      role="link"
                      tabIndex={0}
                      aria-label={`${vehicleLabel(s.vehicle)} · ${formatDate(s.startedAt)}`}
                      onClick={() => router.push(href)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") router.push(href);
                      }}
                      className="group cursor-pointer border-t border-border transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                    >
                      {/* Trip */}
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                        {formatDate(s.startedAt)}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums text-muted-foreground">
                        {formatTime(s.startedAt)}–{formatTime(s.endedAt)}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums text-muted-foreground">
                        {formatDuration(t, s.durationSec)}
                      </td>

                      {/* Vehicle */}
                      <td className="border-l border-border px-3 py-2 font-medium">
                        <span className="block max-w-[10rem] truncate" title={vehicleLabel(s.vehicle)}>
                          {vehicleLabel(s.vehicle)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        <span
                          className="block max-w-[9rem] truncate"
                          title={dash(s.vehicle?.manufacturer)}
                        >
                          {dash(s.vehicle?.manufacturer)}
                        </span>
                      </td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">
                        <span className="block max-w-[11rem] truncate" title={dash(s.vehicle?.vin)}>
                          {dash(s.vehicle?.vin)}
                        </span>
                      </td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">
                        <span
                          className="block max-w-[9rem] truncate"
                          title={dash(s.vehicle?.vuSerial)}
                        >
                          {dash(s.vehicle?.vuSerial)}
                        </span>
                      </td>

                      {/* Driver */}
                      <td className="border-l border-border px-3 py-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="max-w-[9rem] truncate" title={driverLabel(s.driver)}>
                            {driverLabel(s.driver)}
                          </span>
                          {s.driver?.isStub && <StubBadge t={t} />}
                        </span>
                      </td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">
                        <span
                          className="block max-w-[10rem] truncate"
                          title={dash(s.driver?.cardNumber)}
                        >
                          {dash(s.driver?.cardNumber)}
                        </span>
                      </td>

                      {/* Speed */}
                      <td className="border-l border-border px-3 py-2 text-right tabular-nums">
                        {Math.round(s.avgSpeedKmh)}
                      </td>
                      <td
                        className={cn(
                          "px-3 py-2 text-right font-medium tabular-nums",
                          s.hasOverspeed && "text-status-overdue",
                        )}
                      >
                        {s.maxSpeedKmh}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                        {s.sampleCount}
                      </td>

                      {/* Status */}
                      <td className="border-l border-border px-3 py-2">
                        <span className="flex flex-col items-start gap-1">
                          <StatusCell session={s} t={t} />
                        </span>
                      </td>

                      {/* Source */}
                      <td className="border-l border-border px-3 py-2 text-muted-foreground">
                        <span className="block max-w-[13rem] truncate" title={s.sourceName}>
                          {s.sourceName}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="border-l border-border px-3 py-2">
                        <span className="flex justify-end">
                          <Link
                            href={href}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t("sessions.colOpen")}
                            className="text-muted-foreground transition-colors group-hover:text-foreground"
                          >
                            <ChevronRight className="size-4" strokeWidth={2} />
                          </Link>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
