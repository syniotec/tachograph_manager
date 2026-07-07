import type { LiableParty } from "@prisma/client";
import { Info, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/domain/EmptyState";
import { StatusChip } from "@/components/domain/StatusChip";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { formatDate, formatEur } from "@/lib/format";
import type { Translate } from "@/lib/i18n/config";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { cn } from "@/lib/utils";
import {
  liablePartyLabel,
  SEVERITY_CODE,
  severityLabel,
  severityToVariant,
  violationArticle,
  violationCategory,
  violationDescription,
} from "@/lib/violations/labels";
import { listViolations, type ViolationRow } from "@/lib/violations/queries";
import {
  FinesByParty,
  type PartyFine,
  type SeverityBar,
  SeverityBars,
  type SeverityCounts,
  SeverityDonut,
  ViolationsOverTime,
  type WeekBucket,
} from "./SeverityCharts";

// Party order for the fines-by-liability chart; only parties with fines render.
const PARTY_ORDER: LiableParty[] = ["DRIVER", "COMPANY", "WORKING_TIME"];

const ROW =
  "grid grid-cols-[6rem_7.5rem_6rem_minmax(11rem,1fr)_5.5rem_9.5rem] items-center gap-3 px-3";

const WEEKS = 12;
const WEEK_MS = 7 * 86_400_000;
const TOP_N = 8;

function emptyCounts(): SeverityCounts {
  return { MINOR: 0, SERIOUS: 0, VERY_SERIOUS: 0, MOST_SERIOUS: 0 };
}

// Request-time clock, isolated so "now" is captured once and the render stays pure.
function requestNowMs(): number {
  return Date.now();
}

// Accumulate a violation into a keyed stacked-bar map.
function bump(map: Map<string, SeverityBar>, label: string, severity: ViolationRow["severity"]) {
  const bar = map.get(label) ?? { label, total: 0, bySeverity: emptyCounts() };
  bar.total += 1;
  bar.bySeverity[severity] += 1;
  map.set(label, bar);
}

// All numbers come straight from the loaded rows — no synthetic aggregates. One
// pass fills the severity totals, the per-entity and per-type stacks, and the
// 12-week trend buckets that drive the charts.
function summarize(t: Translate, violations: ViolationRow[], nowMs: number) {
  const severityCounts = emptyCounts();
  const drivers = new Set<string>();
  const vehicles = new Set<string>();
  const byVehicle = new Map<string, SeverityBar>();
  const byDriver = new Map<string, SeverityBar>();
  const byType = new Map<string, SeverityBar>();
  const partyFines = new Map<LiableParty, PartyFine>();
  let totalFine = 0;

  const weeks: WeekBucket[] = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(nowMs - (WEEKS - i) * WEEK_MS);
    return {
      label: `${start.getDate()}.${start.getMonth() + 1}.`,
      fullLabel: formatDate(start),
      total: 0,
      bySeverity: emptyCounts(),
    };
  });

  for (const v of violations) {
    severityCounts[v.severity] += 1;

    const driver = driverLabel(v.driver);
    drivers.add(driver);
    bump(byDriver, driver, v.severity);
    // Aggregate day/week violations (and merged-episode breaks) have no single
    // vehicle — exclude them from the vehicle ranking/count so a blank "—" bucket
    // can't top the offenders chart.
    if (v.vehicle) {
      const vehicle = vehicleLabel(v.vehicle);
      vehicles.add(vehicle);
      bump(byVehicle, vehicle, v.severity);
    }
    // Group by human category (falls back to the article code for legacy rows).
    bump(byType, violationCategory(t, v.category, v.code), v.severity);

    const fine = v.fineEur ?? 0;
    totalFine += fine;
    if (v.liableParty) {
      const pf = partyFines.get(v.liableParty) ?? { party: v.liableParty, count: 0, fineSum: 0 };
      pf.count += 1;
      pf.fineSum += fine;
      partyFines.set(v.liableParty, pf);
    }

    const idxFromEnd = Math.floor((nowMs - v.occurredAt.getTime()) / WEEK_MS);
    if (idxFromEnd >= 0 && idxFromEnd < WEEKS) {
      const w = weeks[WEEKS - 1 - idxFromEnd];
      w.total += 1;
      w.bySeverity[v.severity] += 1;
    }
  }

  const topBars = (m: Map<string, SeverityBar>) =>
    [...m.values()].sort((a, b) => b.total - a.total).slice(0, TOP_N);

  return {
    total: violations.length,
    severe: severityCounts.VERY_SERIOUS + severityCounts.MOST_SERIOUS,
    severityCounts,
    driverCount: drivers.size,
    vehicleCount: vehicles.size,
    totalFine,
    partyFines: PARTY_ORDER.map((p) => partyFines.get(p)).filter((p): p is PartyFine => Boolean(p)),
    weeks,
    typeBars: [...byType.values()].sort((a, b) => b.total - a.total),
    driverBars: topBars(byDriver),
    vehicleBars: topBars(byVehicle),
  };
}

function Tile({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: number | string;
  sub: string;
  tone?: "overdue";
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-background p-4">
      <span className="text-2xs tracking-wide text-muted-foreground uppercase">{label}</span>
      <span
        className={cn(
          "text-2xl font-semibold tabular-nums",
          tone === "overdue" && value !== 0 ? "text-status-overdue" : "text-foreground",
        )}
      >
        {value}
      </span>
      <span className="text-xs text-muted-foreground">{sub}</span>
    </div>
  );
}

export default async function ViolationsPage() {
  const t = await getTranslations();
  const companyId = await getSessionCompanyId();
  const violations = await listViolations(companyId);

  const summary = summarize(t, violations, requestNowMs());

  return (
    <>
      <AppHeader title={t("nav.violations")} tooltip={t("violations.tooltip")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
          {violations.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
              <span>{t("violations.methodologyBanner")}</span>
            </div>
          )}

          {violations.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              tone="ok"
              title={t("violations.emptyTitle")}
              description={t("violations.emptyDescription")}
              className="mx-auto max-w-xl"
            />
          ) : (
            <>
              {/* Severity KPIs */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Tile
                  label={t("violations.tileViolations")}
                  value={summary.total}
                  sub={t("violations.tileTotal")}
                />
                <Tile
                  label={t("violations.tileSerious")}
                  value={summary.severe}
                  sub={t("violations.tileVsiMsi")}
                  tone="overdue"
                />
                <Tile
                  label={t("violations.tileFines")}
                  value={formatEur(summary.totalFine)}
                  sub={t("violations.tileFinesSub")}
                />
                <Tile
                  label={t("violations.tileDrivers")}
                  value={summary.driverCount}
                  sub={t("violations.tileDriversSub")}
                />
                <Tile
                  label={t("violations.tileVehicles")}
                  value={summary.vehicleCount}
                  sub={t("violations.tileVehiclesSub")}
                />
              </div>

              {/* Trend hero */}
              <ViolationsOverTime weeks={summary.weeks} />

              {/* Severity mix + violation-type breakdown */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <SeverityDonut counts={summary.severityCounts} />
                <SeverityBars
                  title={t("violations.charts.byType")}
                  tooltip={t("violations.charts.byTypeTooltip")}
                  bars={summary.typeBars}
                />
              </div>

              {/* Top offenders: drivers + vehicles */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <SeverityBars
                  title={t("violations.charts.byDriver")}
                  tooltip={t("violations.charts.byDriverTooltip")}
                  bars={summary.driverBars}
                  footnote={t("violations.charts.footnote")}
                  emptyLabel={t("violations.charts.noneYet")}
                />
                <SeverityBars
                  title={t("violations.charts.byVehicle")}
                  tooltip={t("violations.charts.byVehicleTooltip")}
                  bars={summary.vehicleBars}
                  footnote={t("violations.charts.footnote")}
                  emptyLabel={t("violations.charts.noneYet")}
                />
              </div>

              {/* Fines split by liable party (guide-value Bußgeldkatalog totals) */}
              {summary.partyFines.length > 0 && <FinesByParty parties={summary.partyFines} />}

              <h2 className="mt-2 text-sm font-semibold">{t("violations.allViolations")}</h2>
              {/* Mobile / tablet: stacked cards */}
              <ul className="flex flex-col gap-2 lg:hidden">
                {violations.map((v) => (
                  <li
                    key={v.id}
                    className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">
                        {t("violations.codePrefix", { code: violationArticle(t, v.code) })}
                      </span>
                      <StatusChip status={severityToVariant(v.severity)}>
                        {SEVERITY_CODE[v.severity]} · {severityLabel(t, v.severity)}
                      </StatusChip>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      <span className="text-foreground">{violationCategory(t, v.category, v.code)}</span>
                      {" · "}
                      {v.category ? v.description : violationDescription(t, v.code, v.description)}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="tabular-nums">{formatDate(v.occurredAt)}</span>
                      <span className="truncate">{driverLabel(v.driver)}</span>
                      <span className="truncate">{vehicleLabel(v.vehicle)}</span>
                      <span className="ml-auto font-medium text-foreground tabular-nums">
                        {formatEur(v.fineEur ?? 0)}
                        {v.liableParty ? ` · ${liablePartyLabel(t, v.liableParty)}` : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop: dense table */}
              <div className="hidden overflow-x-auto rounded-lg border border-border bg-background lg:block">
                <div
                  className={`${ROW} h-9 min-w-[56rem] border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
                >
                  <span>{t("violations.colDate")}</span>
                  <span>{t("violations.colDriver")}</span>
                  <span>{t("violations.colVehicle")}</span>
                  <span>{t("violations.colViolation")}</span>
                  <span className="text-right">{t("violations.colFine")}</span>
                  <span className="text-right">{t("violations.colSeverity")}</span>
                </div>

                <ul className="divide-y divide-border">
                  {violations.map((v) => (
                    <li key={v.id} className={`${ROW} min-w-[56rem] py-2.5 text-sm`}>
                      <span className="tabular-nums">{formatDate(v.occurredAt)}</span>
                      <span className="truncate">{driverLabel(v.driver)}</span>
                      <span className="truncate">{vehicleLabel(v.vehicle)}</span>
                      <span className="flex min-w-0 flex-col">
                        <span className="font-medium">
                          {t("violations.codePrefix", { code: violationArticle(t, v.code) })}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {violationCategory(t, v.category, v.code)}
                          {" · "}
                          {v.category ? v.description : violationDescription(t, v.code, v.description)}
                        </span>
                      </span>
                      <span className="flex flex-col items-end">
                        <span className="font-medium tabular-nums">{formatEur(v.fineEur ?? 0)}</span>
                        {v.liableParty && (
                          <span className="text-2xs text-muted-foreground">
                            {liablePartyLabel(t, v.liableParty)}
                          </span>
                        )}
                      </span>
                      <span className="flex justify-end">
                        <StatusChip status={severityToVariant(v.severity)}>
                          {SEVERITY_CODE[v.severity]} · {severityLabel(t, v.severity)}
                        </StatusChip>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}
