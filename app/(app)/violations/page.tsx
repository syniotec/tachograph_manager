import { FlaskConical, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/domain/EmptyState";
import { StatusChip } from "@/components/domain/StatusChip";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { cn } from "@/lib/utils";
import {
  SEVERITY_CODE,
  severityLabel,
  severityToVariant,
  violationArticle,
  violationDescription,
} from "@/lib/violations/labels";
import { listViolations, type ViolationRow } from "@/lib/violations/queries";
import {
  type SeverityCounts,
  SeverityDistribution,
  type VehicleSeverityBar,
  ViolationsByVehicle,
} from "./SeverityCharts";

const ROW =
  "grid grid-cols-[6.5rem_8rem_6rem_minmax(12rem,1fr)_10rem] items-center gap-3 px-3";

function emptyCounts(): SeverityCounts {
  return { MINOR: 0, SERIOUS: 0, VERY_SERIOUS: 0, MOST_SERIOUS: 0 };
}

// All dashboard numbers come straight from the loaded rows — no synthetic
// aggregates. Severity counts feed the distribution bar; the per-vehicle bars
// group the same rows by their vehicle label.
function summarize(violations: ViolationRow[]) {
  const severityCounts = emptyCounts();
  const drivers = new Set<string>();
  const byVehicle = new Map<string, VehicleSeverityBar>();

  for (const v of violations) {
    severityCounts[v.severity] += 1;
    drivers.add(driverLabel(v.driver));

    const label = vehicleLabel(v.vehicle);
    const bar = byVehicle.get(label) ?? { label, total: 0, bySeverity: emptyCounts() };
    bar.total += 1;
    bar.bySeverity[v.severity] += 1;
    byVehicle.set(label, bar);
  }

  const severe = severityCounts.VERY_SERIOUS + severityCounts.MOST_SERIOUS;
  const vehicleBars = [...byVehicle.values()].sort((a, b) => b.total - a.total);

  return {
    total: violations.length,
    severe,
    severityCounts,
    driverCount: drivers.size,
    vehicleBars,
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

  const hasMock = violations.some((v) => v.isMock);
  const summary = summarize(violations);

  return (
    <>
      <AppHeader title={t("nav.violations")} tooltip={t("violations.tooltip")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
          {hasMock && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <FlaskConical className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
              <span>{t("violations.demoBanner")}</span>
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
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
                  label={t("violations.tileDrivers")}
                  value={summary.driverCount}
                  sub={t("violations.tileDriversSub")}
                />
                <Tile
                  label={t("violations.tileVehicles")}
                  value={summary.vehicleBars.length}
                  sub={t("violations.tileDriversSub")}
                />
              </div>

              {/* Charts: severity distribution + (when meaningful) per-vehicle ranking */}
              {summary.vehicleBars.length > 1 ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <SeverityDistribution counts={summary.severityCounts} />
                  <ViolationsByVehicle bars={summary.vehicleBars} />
                </div>
              ) : (
                <SeverityDistribution counts={summary.severityCounts} />
              )}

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
                      {violationDescription(t, v.code, v.description)}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="tabular-nums">{formatDate(v.occurredAt)}</span>
                      <span className="truncate">{driverLabel(v.driver)}</span>
                      <span className="truncate">{vehicleLabel(v.vehicle)}</span>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop: dense table */}
              <div className="hidden overflow-x-auto rounded-lg border border-border bg-background lg:block">
                <div
                  className={`${ROW} h-9 min-w-[52rem] border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
                >
                  <span>{t("violations.colDate")}</span>
                  <span>{t("violations.colDriver")}</span>
                  <span>{t("violations.colVehicle")}</span>
                  <span>{t("violations.colViolation")}</span>
                  <span className="text-right">{t("violations.colSeverity")}</span>
                </div>

                <ul className="divide-y divide-border">
                  {violations.map((v) => (
                    <li key={v.id} className={`${ROW} min-w-[52rem] py-2.5 text-sm`}>
                      <span className="tabular-nums">{formatDate(v.occurredAt)}</span>
                      <span className="truncate">{driverLabel(v.driver)}</span>
                      <span className="truncate">{vehicleLabel(v.vehicle)}</span>
                      <span className="flex min-w-0 flex-col">
                        <span className="font-medium">
                          {t("violations.codePrefix", { code: violationArticle(t, v.code) })}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {violationDescription(t, v.code, v.description)}
                        </span>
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
