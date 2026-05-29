import { FlaskConical } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { StatusChip } from "@/components/domain/StatusChip";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { SEVERITY_CODE, SEVERITY_LABEL, severityToVariant } from "@/lib/violations/labels";
import { listViolations } from "@/lib/violations/queries";

const ROW =
  "grid grid-cols-[6.5rem_8rem_6rem_minmax(12rem,1fr)_10rem] items-center gap-3 px-3";

export default async function ViolationsPage() {
  const t = await getTranslations("nav");
  const companyId = await getSessionCompanyId();
  const violations = await listViolations(companyId);

  const hasMock = violations.some((v) => v.isMock);

  return (
    <>
      <AppHeader title={t("violations")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="flex flex-col gap-4">
          {hasMock && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <FlaskConical className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
              <span>
                Demo-Daten: Diese Verstöße sind Beispielwerte. Die automatische
                EU-561-Auswertung der Lenk- und Ruhezeiten folgt in einer späteren
                Phase.
              </span>
            </div>
          )}

          {violations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Keine Verstöße erfasst.</p>
          ) : (
            <>
              {/* Mobile / tablet: stacked cards */}
              <ul className="flex flex-col gap-2 lg:hidden">
                {violations.map((v) => (
                  <li
                    key={v.id}
                    className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">EU 561 · {v.code}</span>
                      <StatusChip status={severityToVariant(v.severity)}>
                        {SEVERITY_CODE[v.severity]} · {SEVERITY_LABEL[v.severity]}
                      </StatusChip>
                    </div>
                    <span className="text-xs text-muted-foreground">{v.description}</span>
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
                  <span>Datum</span>
                  <span>Fahrer</span>
                  <span>Fahrzeug</span>
                  <span>Verstoß</span>
                  <span className="text-right">Schwere</span>
                </div>

                <ul className="divide-y divide-border">
                  {violations.map((v) => (
                    <li key={v.id} className={`${ROW} min-w-[52rem] py-2.5 text-sm`}>
                      <span className="tabular-nums">{formatDate(v.occurredAt)}</span>
                      <span className="truncate">{driverLabel(v.driver)}</span>
                      <span className="truncate">{vehicleLabel(v.vehicle)}</span>
                      <span className="flex min-w-0 flex-col">
                        <span className="font-medium">EU 561 · {v.code}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {v.description}
                        </span>
                      </span>
                      <span className="flex justify-end">
                        <StatusChip status={severityToVariant(v.severity)}>
                          {SEVERITY_CODE[v.severity]} · {SEVERITY_LABEL[v.severity]}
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
