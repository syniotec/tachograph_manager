"use client";

import { Check, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/format";
import { vehicleLabel } from "@/lib/sessions/labels";
import { cn } from "@/lib/utils";
import { type VehicleEditState, updateVehicle } from "../actions";

export interface EditableVehicle {
  id: string;
  registration: string | null;
  vin: string | null;
  manufacturer: string | null;
  vuSerial: string | null;
  sessionCount: number;
  overspeedSessionCount: number;
  lastSessionAt: Date | null;
}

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

// Identity card for a vehicle profile with an inline edit toggle. Read-only stats
// by default; the pencil opens a form over the master-data fields (registration,
// VIN, manufacturer, and the VU serial / device identifier). Saving runs the
// updateVehicle action, which cascades a serial change to the linked download
// history and recomputes deadlines, then revalidates so the fresh values render.
export function VehicleProfileCard({
  vehicle,
  operator,
}: {
  vehicle: EditableVehicle;
  operator: string | null;
}) {
  const t = useTranslations();
  const [editing, setEditing] = useState(false);
  const [state, formAction, isPending] = useActionState<VehicleEditState, FormData>(
    updateVehicle,
    {},
  );
  const uid = useId();

  const title = vehicleLabel(vehicle);
  // Remount the (uncontrolled) form when the persisted values change — e.g. after
  // a save revalidates the page — so inputs pick up fresh defaults on mount rather
  // than mutating an already-initialised default value.
  const formKey = [vehicle.registration, vehicle.vin, vehicle.manufacturer, vehicle.vuSerial].join(
    "|",
  );

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{title}</span>
          <span className="text-xs text-muted-foreground">
            {vehicle.manufacturer ?? t("vehicles.detail.noManufacturer")}
          </span>
          {operator && (
            <span className="text-xs text-muted-foreground">
              {t("vehicles.detail.operator")}: {operator}
            </span>
          )}
        </div>
        {!editing && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" strokeWidth={2} />
            {t("common.edit")}
          </Button>
        )}
      </div>

      {editing ? (
        <form key={formKey} action={formAction} className="border-t border-border p-4">
          <input type="hidden" name="id" value={vehicle.id} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-reg`}>{t("vehicles.edit.registration")}</Label>
              <Input
                id={`${uid}-reg`}
                name="registration"
                defaultValue={vehicle.registration ?? ""}
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-serial`}>{t("vehicles.edit.vuSerial")}</Label>
              <Input
                id={`${uid}-serial`}
                name="vuSerial"
                defaultValue={vehicle.vuSerial ?? ""}
                placeholder={t("vehicles.edit.vuSerialHint")}
                maxLength={16}
                autoCapitalize="characters"
                autoComplete="off"
                className="tabular-nums uppercase"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-vin`}>{t("vehicles.edit.vin")}</Label>
              <Input
                id={`${uid}-vin`}
                name="vin"
                defaultValue={vehicle.vin ?? ""}
                maxLength={17}
                autoCapitalize="characters"
                autoComplete="off"
                className="tabular-nums uppercase"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-mfr`}>{t("vehicles.edit.manufacturer")}</Label>
              <Input
                id={`${uid}-mfr`}
                name="manufacturer"
                defaultValue={vehicle.manufacturer ?? ""}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            {state.ok && (
              <span className="mr-auto flex items-center gap-1 text-xs text-status-ok">
                <Check className="size-3.5" strokeWidth={2.5} /> {t("common.saved")}
              </span>
            )}
            {state.error && (
              <span className="mr-auto text-xs text-status-overdue">{t(state.error)}</span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditing(false)}
            >
              {state.ok ? t("common.close") : t("common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              <Check className="size-4" strokeWidth={2} />
              {isPending ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      ) : (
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
      )}
    </div>
  );
}
