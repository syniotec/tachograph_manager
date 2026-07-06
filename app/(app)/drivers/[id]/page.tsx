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
import { getDriverDetail } from "@/lib/drivers/queries";
import { formatDate, formatTime } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { listSessions } from "@/lib/sessions/queries";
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

function StubBadge({ label }: { label: string }) {
  return (
    <span className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete">
      {label}
    </span>
  );
}

// Request-time clock read, isolated from the component body so the countdown
// "now" is captured once per request and passed down as a stable prop (keeping
// the purity lint happy and server/client render in agreement).
function requestNowMs(): number {
  return Date.now();
}

export default async function DriverDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations();
  const companyId = await getSessionCompanyId();
  const driver = await getDriverDetail(companyId, id);

  if (!driver) notFound();

  const [deadlines, sessions] = await Promise.all([
    listDeadlines(companyId),
    listSessions(companyId, 15, { driverId: id }),
  ]);
  const driverDeadlines = deadlines.filter((d) => d.driverId === id);
  const nowMs = requestNowMs();
  const title = driverLabel(driver);

  return (
    <>
      <AppHeader title={title} breadcrumb={[{ label: t("nav.drivers") }, { label: title }]} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <Link
            href="/drivers"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} />
            {t("drivers.detail.backToAll")}
          </Link>

          {/* Identity + stats */}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-foreground">{title}</span>
                {driver.isStub && <StubBadge label={t("drivers.stubShort")} />}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border p-4 sm:grid-cols-3 lg:grid-cols-4">
              <Stat
                label={t("drivers.detail.statCardNumber")}
                value={driver.cardNumber ?? t("drivers.noCard")}
              />
              <Stat label={t("drivers.detail.statTrips")} value={String(driver.sessionCount)} />
              <Stat
                label={t("drivers.detail.statOverspeed")}
                value={String(driver.overspeedSessionCount)}
                accent={driver.overspeedSessionCount > 0}
              />
              <Stat
                label={t("drivers.detail.statLastActivity")}
                value={driver.lastSessionAt ? formatDate(driver.lastSessionAt) : "—"}
              />
            </div>
          </div>

          {/* Deadlines */}
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <SectionHeader title={t("drivers.detail.deadlinesHeading")} />
            {driverDeadlines.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                {t("drivers.detail.deadlinesEmpty")}
              </p>
            ) : (
              <DeadlineList deadlines={driverDeadlines} subject={title} nowMs={nowMs} />
            )}
          </section>

          {/* Recent trips */}
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <SectionHeader
              title={t("drivers.detail.tripsHeading")}
              href="/sessions"
              allLabel={t("dashboard.all")}
            />
            {sessions.length === 0 ? (
              <EmptyState
                icon={Route}
                title={t("drivers.detail.tripsEmptyTitle")}
                description={t("drivers.detail.tripsEmptyDescription")}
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
                        <span className="truncate font-medium">{vehicleLabel(s.vehicle)}</span>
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

          {/* Linked card downloads */}
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <SectionHeader title={t("drivers.detail.filesHeading")} />
            {driver.files.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={t("drivers.detail.filesEmptyTitle")}
                description={t("drivers.detail.filesEmptyDescription")}
                className="m-4"
              />
            ) : (
              <ul className="divide-y divide-border">
                {driver.files.map((f) => (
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
