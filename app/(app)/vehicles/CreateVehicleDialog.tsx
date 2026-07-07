"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type VehicleCreateState, createVehicle } from "./actions";

// "New vehicle" flow: a modal over the vehicle master-data fields (registration,
// VIN, manufacturer, VU serial). On success the action returns the new id; we
// toast and navigate to the fresh profile so the user can continue (e.g. record
// the §57b date). Mirrors the inline VehicleProfileCard editor's field set and
// useActionState pattern.
//
// Two mount modes: standalone with its own trigger button (the list-page
// toolbar), or triggerless + controlled via `open`/`onOpenChange` (opened from
// the global create menu). When controlled, the route change on success unmounts
// the whole subtree, so there is still no close-in-effect (see the effect below).
export function CreateVehicleDialog({
  open,
  onOpenChange,
  showTrigger = true,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
} = {}) {
  const t = useTranslations();
  const router = useRouter();
  const [state, formAction, isPending] = useActionState<VehicleCreateState, FormData>(
    createVehicle,
    {},
  );
  const uid = useId();

  // On success the action returns the new id: confirm and navigate to the fresh
  // profile. The route change unmounts this page (and the dialog with it), so no
  // explicit close is needed — which also keeps this effect free of setState.
  useEffect(() => {
    if (state.ok && state.id) {
      toast.success(t("vehicles.create.created"));
      router.push(`/vehicles/${state.id}`);
    }
  }, [state, router, t]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {showTrigger && (
        <Dialog.Trigger className={buttonVariants({ size: "sm" })}>
          <Plus className="size-4" strokeWidth={2.5} />
          {t("vehicles.create.button")}
        </Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px]" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-background p-5 shadow-xl outline-none">
          <Dialog.Title className="text-base font-semibold text-foreground">
            {t("vehicles.create.title")}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t("vehicles.create.description")}
          </Dialog.Description>

          <form action={formAction} className="mt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${uid}-reg`}>{t("vehicles.edit.registration")}</Label>
                <Input id={`${uid}-reg`} name="registration" autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${uid}-vin`}>{t("vehicles.edit.vin")}</Label>
                <Input id={`${uid}-vin`} name="vin" autoComplete="off" className="tabular-nums" />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${uid}-mfr`}>{t("vehicles.edit.manufacturer")}</Label>
                <Input id={`${uid}-mfr`} name="manufacturer" autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${uid}-serial`}>{t("vehicles.edit.vuSerial")}</Label>
                <Input
                  id={`${uid}-serial`}
                  name="vuSerial"
                  placeholder={t("vehicles.edit.vuSerialHint")}
                  maxLength={16}
                  autoCapitalize="characters"
                  autoComplete="off"
                  className="tabular-nums uppercase"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              {state.error && (
                <span className="mr-auto text-xs text-status-overdue">{t(state.error)}</span>
              )}
              <Dialog.Close className={buttonVariants({ variant: "outline", size: "sm" })}>
                {t("common.cancel")}
              </Dialog.Close>
              <Button type="submit" size="sm" disabled={isPending}>
                <Plus className="size-4" strokeWidth={2} />
                {isPending ? t("common.saving") : t("vehicles.create.submit")}
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
