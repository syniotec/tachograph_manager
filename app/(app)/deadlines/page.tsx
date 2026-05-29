import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { StatusChip, deadlineStatusToVariant } from "@/components/domain/StatusChip";
import { AppHeader } from "@/components/shell/AppHeader";
import { buttonVariants } from "@/components/ui/button";
import { getSessionCompanyId } from "@/lib/auth/session";
import { DEADLINE_STATUS_LABEL, DEADLINE_TYPE_LABEL } from "@/lib/deadlines/labels";
import { type DeadlineRow, listDeadlines } from "@/lib/deadlines/queries";
import { formatDate } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { Calibration57bForm } from "./Calibration57bForm";

const ROW =
  "grid grid-cols-[12rem_minmax(8rem,1fr)_14rem_7rem_8rem] items-center gap-3 px-3";

// The deadline basis date. For §57b it's a manual entry (inline form); the other
// two clocks are derived from file last-activity dates and shown read-only.
function BasisCell({ d }: { d: DeadlineRow }) {
  if (d.type === "CALIBRATION_57B" && d.vehicleId) {
    return (
      <Calibration57bForm
        vehicleId={d.vehicleId}
        defaultValue={d.lastCompletedAt?.toISOString().slice(0, 10)}
      />
    );
  }
  return (
    <span className="tabular-nums text-muted-foreground">
      {d.lastCompletedAt ? formatDate(d.lastCompletedAt) : "—"}
    </span>
  );
}

// Driver-card rows name a driver; vehicle/§57b rows name a vehicle.
function SubjectCell({ d }: { d: DeadlineRow }) {
  if (d.driverId && d.driver) {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{driverLabel(d.driver)}</span>
        {d.driver.isStub && (
          <span
            title="Nicht verknüpfte Karte"
            className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete"
          >
            Stub
          </span>
        )}
      </span>
    );
  }
  return <span className="truncate">{vehicleLabel(d.vehicle)}</span>;
}

export default async function DeadlinesPage() {
  const t = await getTranslations("nav");
  const companyId = await getSessionCompanyId();
  const deadlines = await listDeadlines(companyId);

  return (
    <>
      <AppHeader title={t("deadlines")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        {deadlines.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Noch keine Fristen.{" "}
            <Link href="/upload" className="text-primary hover:underline">
              Tachograph-Datei hochladen
            </Link>
            , um die Fristen-Uhren zu starten.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-end">
              <a
                href="/deadlines/export"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Download className="size-3.5" strokeWidth={2} />
                CSV-Export
              </a>
            </div>
            {/* Mobile / tablet: stacked cards (inline §57b form preserved) */}
            <ul className="flex flex-col gap-2 lg:hidden">
              {deadlines.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium">{DEADLINE_TYPE_LABEL[d.type]}</span>
                    <StatusChip status={deadlineStatusToVariant(d.status)}>
                      {DEADLINE_STATUS_LABEL[d.status]}
                    </StatusChip>
                  </div>
                  <div className="text-sm">
                    <SubjectCell d={d} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-2xs tracking-wide text-muted-foreground uppercase">
                        Basis
                      </span>
                      <BasisCell d={d} />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-2xs tracking-wide text-muted-foreground uppercase">
                        Fällig am
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {d.nextDueAt ? formatDate(d.nextDueAt) : "—"}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop: dense table */}
            <div className="hidden overflow-x-auto rounded-lg border border-border bg-background lg:block">
              <div
                className={`${ROW} h-9 min-w-[56rem] border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
              >
                <span>Typ</span>
                <span>Bezug</span>
                <span>Basis</span>
                <span>Fällig am</span>
                <span className="text-right">Status</span>
              </div>

              <ul className="divide-y divide-border">
                {deadlines.map((d) => (
                  <li key={d.id} className={`${ROW} h-12 min-w-[56rem] text-sm`}>
                    <span className="font-medium">{DEADLINE_TYPE_LABEL[d.type]}</span>
                    <SubjectCell d={d} />
                    <BasisCell d={d} />
                    <span className="tabular-nums text-muted-foreground">
                      {d.nextDueAt ? formatDate(d.nextDueAt) : "—"}
                    </span>
                    <span className="flex justify-end">
                      <StatusChip status={deadlineStatusToVariant(d.status)}>
                        {DEADLINE_STATUS_LABEL[d.status]}
                      </StatusChip>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
