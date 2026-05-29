import { ArrowLeft, TriangleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusChip } from "@/components/domain/StatusChip";
import { SpeedChart } from "@/components/charts/SpeedChart";
import { AppHeader } from "@/components/shell/AppHeader";
import { getSessionCompanyId } from "@/lib/auth/session";
import { formatDate, formatDuration, formatTime } from "@/lib/format";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { getSessionDetail } from "@/lib/sessions/queries";
import { cn } from "@/lib/utils";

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
          <div className="rounded-lg border border-border bg-background p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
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

            <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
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
            <SpeedChart samples={s.speed} />
          </div>
        </div>
      </main>
    </>
  );
}
