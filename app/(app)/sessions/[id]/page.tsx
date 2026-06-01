import { ArrowLeft, Gauge, TriangleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusChip } from "@/components/domain/StatusChip";
import { SpeedChart } from "@/components/charts/SpeedChart";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { OVERSPEED_KMH } from "@/lib/ddd/types";
import { formatDate, formatDuration, formatTime, formatTimeSec } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { computeOverspeedRuns } from "@/lib/sessions/overspeed";
import { getSessionDetail } from "@/lib/sessions/queries";
import { cn } from "@/lib/utils";

// Seconds → "2 Min. 4 Sek." / "37 Sek." — overspeed runs are usually short, so
// formatDuration's minute granularity would round them away.
function formatRunDuration(totalSec: number): string {
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return minutes > 0 ? `${minutes} Min. ${seconds} Sek.` : `${seconds} Sek.`;
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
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

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations("nav");
  const companyId = await getSessionCompanyId();
  const s = await getSessionDetail(companyId, id);

  if (!s) notFound();

  const vehicle = vehicleLabel(s.vehicle);
  const driver = driverLabel(s.driver);
  const title = `${vehicle} · ${formatDate(s.startedAt)}`;

  const runs = computeOverspeedRuns(s.speed);
  const overSecTotal = runs.reduce((sum, r) => sum + (r.endSec - r.startSec), 0);
  const startMs = s.startedAt.getTime();

  return (
    <>
      <AppHeader
        title={title}
        breadcrumb={[{ label: t("sessions") }, { label: title }]}
      />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <Link
            href="/sessions"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} />
            Alle Fahrten
          </Link>

          {s.source.isProbableDuplicate && (
            <div className="flex items-start gap-2 rounded-lg border border-status-incomplete/30 bg-status-incomplete/8 px-3 py-2 text-xs text-status-incomplete">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
              <span>
                Diese Fahrt stammt aus einem möglichen Duplikat-Download
                (überlappender Zeitraum). Die Daten werden zur Sicherheit
                beibehalten.
              </span>
            </div>
          )}

          {/* Summary */}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-foreground">{vehicle}</span>
                <span className="text-xs text-muted-foreground">{driver}</span>
              </div>
              {s.hasOverspeed ? (
                <StatusChip status="overdue">Überschreitung</StatusChip>
              ) : (
                <StatusChip status="ok">Keine Überschreitung</StatusChip>
              )}
            </div>

            {/* Overspeed headline strip — only when there's something to report. */}
            {runs.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-border bg-muted/50 px-4 py-2.5 text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-status-overdue">
                  <TriangleAlert className="size-4" strokeWidth={2} />
                  <span className="tabular-nums">{runs.length}</span>
                  {runs.length === 1 ? "Überschreitung" : "Überschreitungen"}
                </span>
                <span className="text-border">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="font-semibold tabular-nums">
                    {formatRunDuration(overSecTotal)}
                  </span>
                  <span className="text-muted-foreground">über Limit</span>
                </span>
                <span className="text-border">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-muted-foreground">Spitze</span>
                  <span className="font-semibold tabular-nums text-status-overdue">
                    {s.maxSpeedKmh} km/h
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    (+{s.maxSpeedKmh - OVERSPEED_KMH})
                  </span>
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-4 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label="Datum" value={formatDate(s.startedAt)} />
              <Stat
                label="Zeitraum"
                value={`${formatTime(s.startedAt)}–${formatTime(s.endedAt)}`}
              />
              <Stat label="Dauer" value={formatDuration(s.durationSec)} />
              <Stat label="Ø km/h" value={String(Math.round(s.avgSpeedKmh))} />
              <Stat label="Max km/h" value={String(s.maxSpeedKmh)} accent={s.hasOverspeed} />
              <Stat label="Messwerte" value={`${s.speed.length} s`} />
            </div>
          </div>

          {/* Speed curve */}
          <div className="rounded-lg border border-border bg-background p-4">
            <div className="mb-3 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
              <h2 className="shrink-0 text-sm font-semibold text-foreground">
                Geschwindigkeitsverlauf
              </h2>
              <span className="min-w-0 truncate text-2xs text-muted-foreground">
                1 Messwert/Sekunde · Quelle: {s.source.originalName}
              </span>
            </div>
            <SpeedChart samples={s.speed} runs={runs} />
          </div>

          {/* Overspeed breakdown — one row per run, derived from the same spans
              the chart shades. */}
          {runs.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-border bg-background">
              <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                <TriangleAlert className="size-4 text-status-overdue" strokeWidth={2} />
                <h2 className="text-sm font-semibold text-foreground">Überschreitungen</h2>
              </div>
              <ul className="divide-y divide-border">
                {runs.map((r) => {
                  const start = new Date(startMs + r.startSec * 1000);
                  const end = new Date(startMs + r.endSec * 1000);
                  return (
                    <li
                      key={r.startSec}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-overdue/10 text-status-overdue">
                          <Gauge className="size-4" strokeWidth={2} />
                        </span>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium tabular-nums text-foreground">
                            {formatTimeSec(start)}–{formatTimeSec(end)}
                          </span>
                          <span className="text-2xs text-muted-foreground">
                            Dauer {formatRunDuration(r.endSec - r.startSec)}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold tabular-nums text-status-overdue">
                          {r.peakKmh} km/h
                        </div>
                        <div className="text-2xs tabular-nums text-muted-foreground">
                          +{r.peakKmh - OVERSPEED_KMH} über Limit
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
