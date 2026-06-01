"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Trash2, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { resetCompanyData } from "./actions";

// Destructive "start fresh" control for demos: wipes everything ingested from
// uploads (sessions, vehicles, drivers, deadlines, violations) behind a confirm
// step. Lives in its own client island so the Settings page stays a server
// component.
export function DataResetCard() {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      try {
        await resetCompanyData();
        setOpen(false);
        toast.success(t("settings.dataResetDone"));
        router.refresh();
      } catch {
        toast.error(t("errors.description"));
      }
    });
  }

  return (
    <section className="rounded-lg border border-border bg-background p-4">
      <div className="mb-3 flex items-center gap-1.5">
        <h2 className="text-sm font-semibold text-foreground">
          {t("settings.dataManagement")}
        </h2>
        <InfoTooltip text={t("settings.dataResetTooltip")} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            {t("settings.dataResetTitle")}
          </p>
          <p className="mt-1 max-w-prose text-xs leading-relaxed text-muted-foreground">
            {t("settings.dataResetDescription")}
          </p>
        </div>

        <AlertDialog.Root open={open} onOpenChange={setOpen}>
          <AlertDialog.Trigger
            render={<Button variant="destructive" size="lg" className="shrink-0" />}
          >
            <Trash2 className="size-4" strokeWidth={2} />
            {t("settings.dataResetButton")}
          </AlertDialog.Trigger>

          <AlertDialog.Portal>
            <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
            <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-background p-5 shadow-xl outline-none transition-all data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
                  <TriangleAlert className="size-5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <AlertDialog.Title className="text-sm font-semibold text-foreground">
                    {t("settings.dataResetConfirmTitle")}
                  </AlertDialog.Title>
                  <AlertDialog.Description className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {t("settings.dataResetConfirmBody")}
                  </AlertDialog.Description>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <AlertDialog.Close
                  disabled={pending}
                  render={<Button variant="outline" size="lg" />}
                >
                  {t("settings.dataResetCancel")}
                </AlertDialog.Close>
                <Button
                  variant="destructive"
                  size="lg"
                  onClick={confirm}
                  disabled={pending}
                >
                  {pending ? t("settings.dataResetBusy") : t("settings.dataResetConfirm")}
                </Button>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      </div>
    </section>
  );
}
