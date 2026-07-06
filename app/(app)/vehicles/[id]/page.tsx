import { ArrowLeft, FileText, Route } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeadlineList } from "@/components/domain/DeadlineList";
import { EmptyState } from "@/components/domain/EmptyState";
import { SectionHeader } from "@/components/domain/SectionHeader";
import { StatusChip } from "@/components/domain/StatusChip";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { listDeadlines } from "@/lib/deadlines/queries";
import { formatDate, formatTime } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { listSessions } from "@/lib/sessions/queries";
import { getVehicleDetail } from "@/lib/vehicles/queries";
import { cn } from "@/lib/utils";

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-2xs tracking-wide text-muted-foreground uppercase">{label}</span>
      <span
        className={cn(
          "text-sm tabular-nums",
          accent ? "font-semibold text-status-overdue" : "text-foreground",
        )}
      >
        {value}
      </span>
    </div>
  );
}

// Request-time clock read, isolated from the component body so the countdown
// "now" is captured once per request and passed down as a stable prop (keeping
// the purity lint happy and server/client render in agreement).
function requestNowMs(): number {
  return Date.now();
}

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations();
  const companyId = await getSessionCompanyId();
  const vehicle = await getVehicleDetail(companyId, id);

  if (!vehicle) notFound();

  const [deadlines, sessions] = await Promise.all([
    listDeadlines(companyId),
    listSessions(companyId, 15, { vehicleId: id }),
  ]);
  const vehicleDeadlines = deadlines.filter((d) => d.vehicleId === id);
  const nowMs = requestNowMs();
  const title = vehicleLabel(vehicle);

  return (
    <>
      <AppHeader title={title} breadcrumb={[{ label: t("nav.vehicles") }, { label: title }]} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <Link
            href="/vehicles"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} />
            {t("vehicles.detail.backToAll")}
          </Link>

          {/* Identity + stats */}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-foreground">{title}</span>
                <span className="text-xs text-muted-foreground">
                  {vehicle.manufacturer ?? t("vehicles.detail.noManufacturer")}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border p-4 sm:grid-cols-3 lg:grid-cols-5">
              <Stat label={t("vehicles.detail.statVin")} value={vehicle.vin ?? "—"} />
              <Stat label={t("vehicles.detail.statVuSerial")} value={vehicle.vuSerial ?? "—"} />
              <Stat label={t("vehicles.detail.statTrips")} value={String(vehicle.sessionCount)} />
              <Stat
                label={t("vehicles.detail.statOverspeed")}
                value={String(vehicle.overspeedSessionCount)}
                accent={vehicle.overspeedSessionCount > 0}
              />
              <Stat
                label={t("vehicles.detail.statLastActivity")}
                value={vehicle.lastSessionAt ? formatDate(vehicle.lastSessionAt) : "—"}
              />
            </div>
          </div>

          {/* Deadlines */}
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <SectionHeader title={t("vehicles.detail.deadlinesHeading")} />
            {vehicleDeadlines.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                {t("vehicles.detail.deadlinesEmpty")}
              </p>
            ) : (
              <DeadlineList deadlines={vehicleDeadlines} subject={title} nowMs={nowMs} />
            )}
          </section>

          {/* Recent trips */}
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <SectionHeader
              title={t("vehicles.detail.tripsHeading")}
              href="/sessions"
              allLabel={t("dashboard.all")}
            />
            {sessions.length === 0 ? (
              <EmptyState
                icon={Route}
                title={t("vehicles.detail.tripsEmptyTitle")}
                description={t("vehicles.detail.tripsEmptyDescription")}
                className="m-4"
              />
            ) : (
              <ul className="divide-y divide-border">
                {sessions.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/sessions/${s.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/40"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{driverLabel(s.driver)}</span>
                        <span className="truncate text-xs tabular-nums text-muted-foreground">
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

          {/* Linked mass-storage downloads */}
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <SectionHeader title={t("vehicles.detail.filesHeading")} />
            {vehicle.files.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={t("vehicles.detail.filesEmptyTitle")}
                description={t("vehicles.detail.filesEmptyDescription")}
                className="m-4"
              />
            ) : (
              <ul className="divide-y divide-border">
                {vehicle.files.map((f) => (
                  <li
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} />
                      <span className="truncate">{f.originalName}</span>
                      {f.isProbableDuplicate && (
                        <span className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete">
                          {t("vehicles.detail.probableDuplicate")}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {t("vehicles.detail.uploadedAt")} {formatDate(f.uploadedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
