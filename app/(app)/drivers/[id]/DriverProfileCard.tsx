"use client";

import { Check, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/format";
import { driverLabel } from "@/lib/sessions/labels";
import { cn } from "@/lib/utils";
import { type DriverEditState, updateDriver } from "../actions";

export interface EditableDriver {
  id: string;
  firstName: string | null;
  lastName: string | null;
  cardNumber: string | null;
  cardExpiryDate: Date | null;
  isStub: boolean;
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

function StubBadge({ label }: { label: string }) {
  return (
    <span className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete">
      {label}
    </span>
  );
}

// Identity card for a driver profile with an inline edit toggle. Read-only stats
// by default; the pencil opens a form over the master-data fields (name, card
// number, card expiry). Saving runs the updateDriver action, which cascades a
// card-number change to the linked download history and recomputes deadlines,
// then revalidates so the fresh values render and the form closes.
export function DriverProfileCard({ driver }: { driver: EditableDriver }) {
  const t = useTranslations();
  const [editing, setEditing] = useState(false);
  const [state, formAction, isPending] = useActionState<DriverEditState, FormData>(
    updateDriver,
    {},
  );
  const uid = useId();

  const title = driverLabel(driver);
  const expiryValue = driver.cardExpiryDate
    ? driver.cardExpiryDate.toISOString().slice(0, 10)
    : "";
  // Remount the (uncontrolled) form when the persisted values change — e.g. after
  // a save revalidates the page — so inputs pick up fresh defaults on mount rather
  // than mutating an already-initialised default value.
  const formKey = [driver.firstName, driver.lastName, driver.cardNumber, expiryValue].join("|");

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="flex items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-foreground">{title}</span>
          {driver.isStub && <StubBadge label={t("drivers.stubShort")} />}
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
          <input type="hidden" name="id" value={driver.id} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-first`}>{t("drivers.edit.firstName")}</Label>
              <Input
                id={`${uid}-first`}
                name="firstName"
                defaultValue={driver.firstName ?? ""}
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-last`}>{t("drivers.edit.lastName")}</Label>
              <Input
                id={`${uid}-last`}
                name="lastName"
                defaultValue={driver.lastName ?? ""}
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-card`}>{t("drivers.edit.cardNumber")}</Label>
              <Input
                id={`${uid}-card`}
                name="cardNumber"
                defaultValue={driver.cardNumber ?? ""}
                placeholder={t("drivers.edit.cardNumberHint")}
                maxLength={16}
                autoCapitalize="characters"
                autoComplete="off"
                className="tabular-nums uppercase"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-expiry`}>{t("drivers.edit.cardExpiry")}</Label>
              <Input
                id={`${uid}-expiry`}
                name="cardExpiryDate"
                type="date"
                defaultValue={expiryValue}
                className="tabular-nums"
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
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border p-4 sm:grid-cols-3 lg:grid-cols-4">
          <Stat
            label={t("drivers.detail.statCardNumber")}
            value={driver.cardNumber ?? t("drivers.noCard")}
          />
          <Stat
            label={t("drivers.detail.statCardExpiry")}
            value={driver.cardExpiryDate ? formatDate(driver.cardExpiryDate) : "—"}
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
      )}
    </div>
  );
}
