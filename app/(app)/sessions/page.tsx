import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { StatusChip } from "@/components/domain/StatusChip";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { formatDate, formatDuration, formatTime } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { listSessions } from "@/lib/sessions/queries";

const ROW =
  "grid grid-cols-[6.5rem_5.5rem_minmax(8rem,1fr)_8.5rem_6rem_4.5rem_4.5rem_7rem] items-center gap-3 px-3";

export default async function SessionsPage() {
  const t = await getTranslations("nav");
  const companyId = await getSessionCompanyId();
  const sessions = await listSessions(companyId);

  return (
    <>
      <AppHeader title={t("sessions")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Noch keine Fahrten.{" "}
            <Link href="/upload" className="text-primary hover:underline">
              Tachograph-Datei hochladen
            </Link>
            , um zu beginnen.
          </p>
        ) : (
          <>
            {/* Mobile / tablet: stacked cards so no column gets scrolled off-screen */}
            <ul className="flex flex-col gap-2 lg:hidden">
              {sessions.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/sessions/${s.id}`}
                    className="flex flex-col gap-1 rounded-lg border border-border bg-background p-3 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{vehicleLabel(s.vehicle)}</span>
                      {s.hasOverspeed ? (
                        <StatusChip status="overdue">Überschreitung</StatusChip>
                      ) : (
                        <StatusChip status="ok">OK</StatusChip>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="truncate">{driverLabel(s.driver)}</span>
                      {s.driver?.isStub && (
                        <span className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete">
                          Stub
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
                      <span>{formatDate(s.startedAt)}</span>
                      <span>
                        {formatTime(s.startedAt)}–{formatTime(s.endedAt)}
                      </span>
                      <span>{formatDuration(s.durationSec)}</span>
                      <span>Ø {Math.round(s.avgSpeedKmh)}</span>
                      <span className="font-medium text-foreground">Max {s.maxSpeedKmh}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            {/* Desktop: dense table */}
            <div className="hidden overflow-x-auto rounded-lg border border-border bg-background lg:block">
              <div
                className={`${ROW} h-9 min-w-[56rem] border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
              >
                <span>Datum</span>
                <span>Fahrzeug</span>
                <span>Fahrer</span>
                <span>Zeitraum</span>
                <span>Dauer</span>
                <span className="text-right">Ø km/h</span>
                <span className="text-right">Max</span>
                <span className="text-right">Status</span>
              </div>

              <ul className="divide-y divide-border">
                {sessions.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/sessions/${s.id}`}
                      className={`${ROW} h-12 min-w-[56rem] text-sm transition-colors hover:bg-muted/40`}
                    >
                      <span className="tabular-nums">{formatDate(s.startedAt)}</span>
                      <span className="truncate font-medium">{vehicleLabel(s.vehicle)}</span>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{driverLabel(s.driver)}</span>
                        {s.driver?.isStub && (
                          <span
                            title="Nicht verknüpfte Karte"
                            className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete"
                          >
                            Stub
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatTime(s.startedAt)}–{formatTime(s.endedAt)}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatDuration(s.durationSec)}
                      </span>
                      <span className="text-right tabular-nums">{Math.round(s.avgSpeedKmh)}</span>
                      <span className="text-right tabular-nums font-medium">{s.maxSpeedKmh}</span>
                      <span className="flex justify-end">
                        {s.hasOverspeed ? (
                          <StatusChip status="overdue">Überschreitung</StatusChip>
                        ) : (
                          <StatusChip status="ok">OK</StatusChip>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </main>
    </>
  );
}
