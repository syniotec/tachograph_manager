"use client";

import type { DeadlineStatus, DeadlineType } from "@prisma/client";
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  Filter,
  HardDriveDownload,
  type LucideIcon,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/domain/EmptyState";
import { StatusChip, deadlineStatusToVariant } from "@/components/domain/StatusChip";
import { buttonVariants } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { MS_PER_DAY } from "@/lib/deadlines/compute";
import { deadlineStatusLabel, deadlineTypeLabel } from "@/lib/deadlines/labels";
import type { DeadlineRow } from "@/lib/deadlines/queries";
import { formatDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/config";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { cn } from "@/lib/utils";
import { Calibration57bEditor } from "./Calibration57bForm";

const ROW_ALL =
  "grid grid-cols-[minmax(13rem,1.2fr)_minmax(8rem,1fr)_7rem_8.5rem_8.5rem_2.5rem] items-center gap-3 px-4";
const ROW_DRIVERS =
  "grid grid-cols-[minmax(9rem,0.9fr)_minmax(9rem,1.2fr)_9.5rem_7rem_8.5rem_8.5rem] items-center gap-3 px-4";
const ROW_VEHICLES =
  "grid grid-cols-[minmax(10rem,1.4fr)_minmax(8rem,1fr)_7rem_8.5rem_8.5rem_2.5rem] items-center gap-3 px-4";

const TYPE_ICON: Record<DeadlineType, LucideIcon> = {
  DRIVER_CARD_DOWNLOAD: CreditCard,
  DRIVER_CARD_EXPIRY: CalendarClock,
  VEHICLE_MASS_STORAGE: HardDriveDownload,
  CALIBRATION_57B: Wrench,
};

// Canonical type order for the filter dropdown (drivers first, then vehicles),
// independent of the row sort so the options don't reshuffle.
const TYPE_ORDER: DeadlineType[] = [
  "DRIVER_CARD_DOWNLOAD",
  "DRIVER_CARD_EXPIRY",
  "VEHICLE_MASS_STORAGE",
  "CALIBRATION_57B",
];

// Countdown text colour follows the row's status so it never contradicts the chip.
const COUNTDOWN_TONE: Record<DeadlineStatus, string> = {
  OVERDUE: "text-status-overdue",
  WARNING: "text-status-pending",
  OK: "text-muted-foreground",
  INCOMPLETE: "text-muted-foreground",
};

type StatusFilter = "all" | "OVERDUE" | "WARNING" | "INCOMPLETE";
type TypeFilter = "all" | DeadlineType;
type Scope = "all" | "drivers" | "vehicles";

// Every DeadlineTracker row is scoped to exactly one entity kind (see
// recompute.ts): driver-card rows carry a driverId, vehicle / §57b rows carry
// a vehicleId. Never both.
function scopeOf(d: DeadlineRow): Exclude<Scope, "all"> {
  return d.driverId ? "drivers" : "vehicles";
}

// Driver-card rows name a driver; vehicle / §57b rows name a vehicle.
function subjectOf(d: DeadlineRow): { label: string; isStub: boolean } {
  if (d.driverId && d.driver) return { label: driverLabel(d.driver), isStub: d.driver.isStub };
  return { label: vehicleLabel(d.vehicle), isStub: false };
}

// Whole-day countdown to the due date — "in 5 days" / "today" / "5 days ago".
function countdown(t: Translate, due: Date | null, nowMs: number): string | null {
  if (!due) return null;
  const days = Math.floor((due.getTime() - nowMs) / MS_PER_DAY);
  if (days < 0) return t("countdown.daysAgo", { days: -days });
  if (days === 0) return t("countdown.today");
  return t("countdown.inDays", { days });
}

function StubBadge({ t }: { t: Translate }) {
  return (
    <span
      title={t("deadlines.stubLabel")}
      className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete"
    >
      {t("deadlines.stubShort")}
    </span>
  );
}

export function DeadlinesView({
  deadlines,
  nowMs,
}: {
  deadlines: DeadlineRow[];
  nowMs: number;
}) {
  const t = useTranslations();
  const [scope, setScope] = useState<Scope>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [query, setQuery] = useState("");
  // Missing §57b dates are the actionable case — surface their editors open by default.
  const [expanded, setExpanded] = useState<Set<string>>(
    () =>
      new Set(
        deadlines
          .filter((d) => d.type === "CALIBRATION_57B" && d.status === "INCOMPLETE")
          .map((d) => d.id),
      ),
  );

  const scopeCounts = useMemo(
    () => ({
      all: deadlines.length,
      drivers: deadlines.filter((d) => scopeOf(d) === "drivers").length,
      vehicles: deadlines.filter((d) => scopeOf(d) === "vehicles").length,
    }),
    [deadlines],
  );

  const scoped = useMemo(
    () => (scope === "all" ? deadlines : deadlines.filter((d) => scopeOf(d) === scope)),
    [deadlines, scope],
  );

  const counts = useMemo(
    () => ({
      all: scoped.length,
      OVERDUE: scoped.filter((d) => d.status === "OVERDUE").length,
      WARNING: scoped.filter((d) => d.status === "WARNING").length,
      INCOMPLETE: scoped.filter((d) => d.status === "INCOMPLETE").length,
    }),
    [scoped],
  );

  // The deadline types actually present in the current scope, in canonical order.
  // Drives the type filter: shown only when the scope holds more than one type
  // (so it's never a dead, single-option control).
  const typeOptions = useMemo(() => {
    const present = new Set(scoped.map((d) => d.type));
    return TYPE_ORDER.filter((type) => present.has(type));
  }, [scoped]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped.filter((d) => {
      if (statusFilter !== "all" && d.status !== statusFilter) return false;
      if (typeFilter !== "all" && d.type !== typeFilter) return false;
      if (q && !subjectOf(d).label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [scoped, statusFilter, typeFilter, query]);

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Switching the entity scope can invalidate the current type filter (e.g. a
  // vehicle-only type while looking at drivers), so reset it alongside.
  function selectScope(next: Scope) {
    setScope(next);
    setTypeFilter("all");
  }

  function reset() {
    setStatusFilter("all");
    setTypeFilter("all");
    setQuery("");
  }

  const scopeTabs: { key: Scope; label: string; count: number }[] = [
    { key: "all", label: t("deadlines.scopeAll"), count: scopeCounts.all },
    { key: "drivers", label: t("deadlines.scopeDrivers"), count: scopeCounts.drivers },
    { key: "vehicles", label: t("deadlines.scopeVehicles"), count: scopeCounts.vehicles },
  ];

  const pills: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: t("deadlines.filterAll"), count: counts.all },
    { key: "OVERDUE", label: t("deadlines.filterOverdue"), count: counts.OVERDUE },
    { key: "WARNING", label: t("deadlines.filterDueSoon"), count: counts.WARNING },
    { key: "INCOMPLETE", label: t("deadlines.filterIncomplete"), count: counts.INCOMPLETE },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Entity scope: all / drivers-only / vehicles-only, each with its own
          table columns below. */}
      <div className="inline-flex items-center gap-1 self-start rounded-lg border border-border bg-background p-1">
        {scopeTabs.map((s) => {
          const active = scope === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => selectScope(s.key)}
              aria-pressed={active}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                active ? "bg-ink text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
              <span className={cn("tabular-nums text-xs", active && "opacity-70")}>{s.count}</span>
            </button>
          );
        })}
      </div>

      {/* Toolbar: status segments · type filter · search · export */}
      <div className="flex flex-wrap items-center gap-2">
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
                  active
                    ? "bg-ink text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
                <span className={cn("tabular-nums", active && "opacity-70")}>{p.count}</span>
              </button>
            );
          })}
        </div>

        {/* Type filter, scoped to the types present in the current view. Hidden
            when the scope holds a single type (it would be a dead control). */}
        {typeOptions.length > 1 && (
          <div className="relative">
            <Filter
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={2}
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              aria-label={t("deadlines.filterByType")}
              className="h-8 cursor-pointer rounded-lg border border-border bg-background pr-7 pl-8 text-xs font-medium outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">{t("deadlines.allTypes")}</option>
              {typeOptions.map((type) => (
                <option key={type} value={type}>
                  {deadlineTypeLabel(t, type)}
                </option>
              ))}
            </select>
          </div>
        )}

        <InfoTooltip text={t("deadlines.statusTooltip")} />

        <div className="relative ml-auto">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("deadlines.searchPlaceholder")}
            aria-label={t("deadlines.searchAria")}
            className="h-8 w-44 rounded-lg border border-border bg-background pr-3 pl-8 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-52"
          />
        </div>

        <a
          href="/deadlines/export"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <Download className="size-3.5" strokeWidth={2} />
          {t("deadlines.csvExport")}
        </a>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title={t("deadlines.noResultsTitle")}
          description={t("deadlines.noResultsDescription")}
          action={
            <button
              type="button"
              onClick={reset}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <X className="size-3.5" />
              {t("deadlines.clearFilters")}
            </button>
          }
          className="mx-auto max-w-xl"
        />
      ) : (
        <>
          {/* Mobile / tablet: stacked cards */}
          <ul className="flex flex-col gap-2 lg:hidden">
            {filtered.map((d) => {
              const Icon = TYPE_ICON[d.type];
              const subj = subjectOf(d);
              const cd = countdown(t, d.nextDueAt, nowMs);
              const is57b = d.type === "CALIBRATION_57B" && Boolean(d.vehicleId);
              const open = expanded.has(d.id);
              return (
                <li
                  key={d.id}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <span className="grid size-7 place-items-center rounded-md bg-muted text-muted-foreground">
                        <Icon className="size-4" strokeWidth={2} />
                      </span>
                      {deadlineTypeLabel(t, d.type)}
                    </span>
                    <StatusChip status={deadlineStatusToVariant(d.status)}>
                      {deadlineStatusLabel(t, d.status)}
                    </StatusChip>
                  </div>
                  <span className="flex min-w-0 items-center gap-1.5 text-sm">
                    <span className="truncate">{subj.label}</span>
                    {subj.isStub && <StubBadge t={t} />}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-2xs tracking-wide text-muted-foreground uppercase">
                        {t("deadlines.colBasis")}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {d.lastCompletedAt ? formatDate(d.lastCompletedAt) : "—"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-2xs tracking-wide text-muted-foreground uppercase">
                        {t("deadlines.colDue")}
                      </span>
                      <span className="tabular-nums">
                        {d.nextDueAt ? formatDate(d.nextDueAt) : "—"}
                        {cd && (
                          <span className={cn("block text-2xs font-medium", COUNTDOWN_TONE[d.status])}>
                            {cd}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                  {is57b &&
                    d.vehicleId &&
                    (open ? (
                      <Calibration57bEditor
                        vehicleId={d.vehicleId}
                        subject={subj.label}
                        lastCompletedAt={d.lastCompletedAt}
                        intervalDays={d.intervalDays}
                        nowMs={nowMs}
                        onClose={() => toggle(d.id)}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggle(d.id)}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "self-start",
                        )}
                      >
                        <Wrench className="size-3.5" />
                        {t("deadlines.record57bDate")}
                      </button>
                    ))}
                </li>
              );
            })}
          </ul>

          {/* Desktop: dense table with expandable §57b editor. Column set
              depends on scope — "all" keeps the original entity-agnostic
              layout; the scoped views trade the generic "Bezug" column for a
              clickable, entity-specific one linking to its profile page. */}
          {scope === "all" && (
            <div className="hidden overflow-hidden rounded-xl border border-border bg-background lg:block">
              <div
                className={`${ROW_ALL} h-9 border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
              >
                <span>{t("deadlines.colType")}</span>
                <span>{t("deadlines.colSubject")}</span>
                <span>{t("deadlines.colBasis")}</span>
                <span>{t("deadlines.colDue")}</span>
                <span>{t("deadlines.colStatus")}</span>
                <span className="sr-only">{t("deadlines.colActions")}</span>
              </div>

              <ul className="divide-y divide-border">
                {filtered.map((d) => {
                  const Icon = TYPE_ICON[d.type];
                  const subj = subjectOf(d);
                  const cd = countdown(t, d.nextDueAt, nowMs);
                  const is57b = d.type === "CALIBRATION_57B" && Boolean(d.vehicleId);
                  const open = expanded.has(d.id);
                  return (
                    <li key={d.id} className={is57b && open ? "bg-misty/30" : undefined}>
                      <div className={`${ROW_ALL} min-h-12 py-2 text-sm`}>
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            className={cn(
                              "grid size-7 place-items-center rounded-md",
                              d.status === "INCOMPLETE"
                                ? "bg-status-incomplete/12 text-status-incomplete"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            <Icon className="size-4" strokeWidth={2} />
                          </span>
                          <span className="font-medium">{deadlineTypeLabel(t, d.type)}</span>
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                          <span className="truncate">{subj.label}</span>
                          {subj.isStub && <StubBadge t={t} />}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {d.lastCompletedAt ? formatDate(d.lastCompletedAt) : "—"}
                        </span>
                        <span className="tabular-nums">
                          {d.nextDueAt ? formatDate(d.nextDueAt) : "—"}
                          {cd && (
                            <span
                              className={cn("block text-2xs font-medium", COUNTDOWN_TONE[d.status])}
                            >
                              {cd}
                            </span>
                          )}
                        </span>
                        <span className="flex">
                          <StatusChip status={deadlineStatusToVariant(d.status)}>
                            {deadlineStatusLabel(t, d.status)}
                          </StatusChip>
                        </span>
                        <span className="flex justify-end">
                          {is57b && (
                            <button
                              type="button"
                              onClick={() => toggle(d.id)}
                              aria-expanded={open}
                              aria-label={t("deadlines.toggle57bEditor")}
                              className={cn(
                                "grid size-7 cursor-pointer place-items-center rounded-md transition-colors hover:bg-muted hover:text-foreground",
                                open ? "text-status-incomplete" : "text-muted-foreground",
                              )}
                            >
                              {open ? (
                                <ChevronUp className="size-4" />
                              ) : (
                                <ChevronDown className="size-4" />
                              )}
                            </button>
                          )}
                        </span>
                      </div>
                      {is57b && open && d.vehicleId && (
                        <div className="px-4 pb-4">
                          <Calibration57bEditor
                            vehicleId={d.vehicleId}
                            subject={subj.label}
                            lastCompletedAt={d.lastCompletedAt}
                            intervalDays={d.intervalDays}
                            nowMs={nowMs}
                            onClose={() => toggle(d.id)}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {scope === "drivers" && (
            <div className="hidden overflow-hidden rounded-xl border border-border bg-background lg:block">
              <div
                className={`${ROW_DRIVERS} h-9 border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
              >
                <span>{t("deadlines.colType")}</span>
                <span>{t("drivers.colDriver")}</span>
                <span>{t("drivers.colCardNumber")}</span>
                <span>{t("deadlines.colBasis")}</span>
                <span>{t("deadlines.colDue")}</span>
                <span>{t("deadlines.colStatus")}</span>
              </div>

              <ul className="divide-y divide-border">
                {filtered.map((d) => {
                  const Icon = TYPE_ICON[d.type];
                  const cd = countdown(t, d.nextDueAt, nowMs);
                  return (
                    <li key={d.id}>
                      <Link
                        href={d.driverId ? `/drivers/${d.driverId}` : "#"}
                        className={`${ROW_DRIVERS} min-h-12 py-2 text-sm transition-colors hover:bg-muted/40`}
                      >
                        <span className="inline-flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-md",
                              d.status === "INCOMPLETE"
                                ? "bg-status-incomplete/12 text-status-incomplete"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            <Icon className="size-4" strokeWidth={2} />
                          </span>
                          <span className="truncate font-medium">
                            {deadlineTypeLabel(t, d.type)}
                          </span>
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5 font-medium">
                          <span className="truncate">{driverLabel(d.driver)}</span>
                          {d.driver?.isStub && <StubBadge t={t} />}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {d.driver?.cardNumber ?? t("drivers.noCard")}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {d.lastCompletedAt ? formatDate(d.lastCompletedAt) : "—"}
                        </span>
                        <span className="tabular-nums">
                          {d.nextDueAt ? formatDate(d.nextDueAt) : "—"}
                          {cd && (
                            <span
                              className={cn("block text-2xs font-medium", COUNTDOWN_TONE[d.status])}
                            >
                              {cd}
                            </span>
                          )}
                        </span>
                        <span className="flex">
                          <StatusChip status={deadlineStatusToVariant(d.status)}>
                            {deadlineStatusLabel(t, d.status)}
                          </StatusChip>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {scope === "vehicles" && (
            <div className="hidden overflow-hidden rounded-xl border border-border bg-background lg:block">
              <div
                className={`${ROW_VEHICLES} h-9 border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
              >
                <span>{t("deadlines.colType")}</span>
                <span>{t("vehicles.colRegistration")}</span>
                <span>{t("deadlines.colBasis")}</span>
                <span>{t("deadlines.colDue")}</span>
                <span>{t("deadlines.colStatus")}</span>
                <span className="sr-only">{t("deadlines.colActions")}</span>
              </div>

              <ul className="divide-y divide-border">
                {filtered.map((d) => {
                  const Icon = TYPE_ICON[d.type];
                  const cd = countdown(t, d.nextDueAt, nowMs);
                  const is57b = d.type === "CALIBRATION_57B" && Boolean(d.vehicleId);
                  const open = expanded.has(d.id);
                  return (
                    <li key={d.id} className={is57b && open ? "bg-misty/30" : undefined}>
                      <div className={`${ROW_VEHICLES} min-h-12 py-2 text-sm`}>
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            className={cn(
                              "grid size-7 place-items-center rounded-md",
                              d.status === "INCOMPLETE"
                                ? "bg-status-incomplete/12 text-status-incomplete"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            <Icon className="size-4" strokeWidth={2} />
                          </span>
                          <span className="font-medium">{deadlineTypeLabel(t, d.type)}</span>
                        </span>
                        <Link
                          href={d.vehicleId ? `/vehicles/${d.vehicleId}` : "#"}
                          className="truncate text-muted-foreground hover:text-foreground hover:underline"
                        >
                          {vehicleLabel(d.vehicle)}
                        </Link>
                        <span className="tabular-nums text-muted-foreground">
                          {d.lastCompletedAt ? formatDate(d.lastCompletedAt) : "—"}
                        </span>
                        <span className="tabular-nums">
                          {d.nextDueAt ? formatDate(d.nextDueAt) : "—"}
                          {cd && (
                            <span
                              className={cn("block text-2xs font-medium", COUNTDOWN_TONE[d.status])}
                            >
                              {cd}
                            </span>
                          )}
                        </span>
                        <span className="flex">
                          <StatusChip status={deadlineStatusToVariant(d.status)}>
                            {deadlineStatusLabel(t, d.status)}
                          </StatusChip>
                        </span>
                        <span className="flex justify-end">
                          {is57b && (
                            <button
                              type="button"
                              onClick={() => toggle(d.id)}
                              aria-expanded={open}
                              aria-label={t("deadlines.toggle57bEditor")}
                              className={cn(
                                "grid size-7 cursor-pointer place-items-center rounded-md transition-colors hover:bg-muted hover:text-foreground",
                                open ? "text-status-incomplete" : "text-muted-foreground",
                              )}
                            >
                              {open ? (
                                <ChevronUp className="size-4" />
                              ) : (
                                <ChevronDown className="size-4" />
                              )}
                            </button>
                          )}
                        </span>
                      </div>
                      {is57b && open && d.vehicleId && (
                        <div className="px-4 pb-4">
                          <Calibration57bEditor
                            vehicleId={d.vehicleId}
                            subject={vehicleLabel(d.vehicle)}
                            lastCompletedAt={d.lastCompletedAt}
                            intervalDays={d.intervalDays}
                            nowMs={nowMs}
                            onClose={() => toggle(d.id)}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}

      <p className="text-2xs text-muted-foreground">{t("deadlines.footnote")}</p>
    </div>
  );
}
