import { FileUp, Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/domain/EmptyState";
import { AppHeader } from "@/components/shell/AppHeader";
import { buttonVariants } from "@/components/ui/button";
import { getSessionCompanyId } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { vehicleLabel } from "@/lib/sessions/labels";
import { listVehicles } from "@/lib/vehicles/queries";

const ROW =
  "grid grid-cols-[7rem_minmax(8rem,1fr)_11rem_8rem_5rem] items-center gap-3 px-3";

export default async function VehiclesPage() {
  const t = await getTranslations("nav");
  const companyId = await getSessionCompanyId();
  const vehicles = await listVehicles(companyId);

  return (
    <>
      <AppHeader title={t("vehicles")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        {vehicles.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="Noch keine Fahrzeuge"
            description="Fahrzeuge werden automatisch aus den Gerätedaten importierter Tachograph-Dateien angelegt."
            action={
              <Link href="/upload" className={buttonVariants({ size: "sm" })}>
                <FileUp className="size-4" />
                Datei hochladen
              </Link>
            }
            className="mx-auto max-w-xl"
          />
        ) : (
          <>
            {/* Mobile / tablet: stacked cards */}
            <ul className="flex flex-col gap-2 lg:hidden">
              {vehicles.map((v) => (
                <li
                  key={v.id}
                  className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{vehicleLabel(v)}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {v.sessionCount} Fahrten
                    </span>
                  </div>
                  {v.manufacturer && (
                    <span className="truncate text-xs text-muted-foreground">
                      {v.manufacturer}
                    </span>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    <span className="tabular-nums">{v.vuSerial ?? "—"}</span>
                    <span>
                      §57b:{" "}
                      <span className="tabular-nums">
                        {v.calibrationDate57b ? formatDate(v.calibrationDate57b) : "—"}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop: dense table */}
            <div className="hidden overflow-x-auto rounded-lg border border-border bg-background lg:block">
              <div
                className={`${ROW} h-9 min-w-[48rem] border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
              >
                <span>Kennzeichen</span>
                <span>Hersteller</span>
                <span>VU-Seriennummer</span>
                <span>§57b-Prüfung</span>
                <span className="text-right">Fahrten</span>
              </div>

              <ul className="divide-y divide-border">
                {vehicles.map((v) => (
                  <li key={v.id} className={`${ROW} h-12 min-w-[48rem] text-sm`}>
                    <span className="truncate font-medium">{vehicleLabel(v)}</span>
                    <span className="truncate text-muted-foreground">
                      {v.manufacturer ?? "—"}
                    </span>
                    <span className="truncate tabular-nums text-muted-foreground">
                      {v.vuSerial ?? "—"}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {v.calibrationDate57b ? formatDate(v.calibrationDate57b) : "—"}
                    </span>
                    <span className="text-right tabular-nums">{v.sessionCount}</span>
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
