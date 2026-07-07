"use client";

import { Popover } from "@base-ui/react/popover";
import { FileUp, Plus, Truck, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { CreateDriverDialog } from "@/app/(app)/drivers/CreateDriverDialog";
import { CreateVehicleDialog } from "@/app/(app)/vehicles/CreateVehicleDialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Which = "driver" | "vehicle" | null;

// The single global create entry point in the header. Opens a small popover
// menu (New driver / New vehicle / Upload) — the first two mount the existing
// create dialogs in controlled/triggerless mode, the third links to /upload.
// The popover closes as soon as an item is picked so it never overlaps the
// dialog. On successful create each dialog navigates to the new profile, which
// unmounts this menu; the cancel/escape path just flips `dialog` back to null.
export function CreateMenu() {
  const t = useTranslations();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<Which>(null);

  function pick(which: "driver" | "vehicle") {
    setMenuOpen(false);
    setDialog(which);
  }

  const itemCls =
    "flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-sm text-popover-foreground transition-colors hover:bg-muted/60";

  return (
    <>
      <Popover.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Popover.Trigger className={cn(buttonVariants({ size: "sm" }), "rounded-full")}>
          <Plus className="size-4" strokeWidth={2.5} />
          <span className="hidden sm:inline">{t("common.create")}</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
            <Popover.Popup className="w-56 origin-[var(--transform-origin)] overflow-hidden rounded-xl border border-border bg-popover py-1 text-popover-foreground shadow-xl outline-none">
              <button type="button" onClick={() => pick("driver")} className={itemCls}>
                <UserPlus className="size-4 text-muted-foreground" strokeWidth={2} />
                {t("header.create.driver")}
              </button>
              <button type="button" onClick={() => pick("vehicle")} className={itemCls}>
                <Truck className="size-4 text-muted-foreground" strokeWidth={2} />
                {t("header.create.vehicle")}
              </button>
              <Link href="/upload" onClick={() => setMenuOpen(false)} className={itemCls}>
                <FileUp className="size-4 text-muted-foreground" strokeWidth={2} />
                {t("header.create.upload")}
              </Link>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      <CreateDriverDialog
        showTrigger={false}
        open={dialog === "driver"}
        onOpenChange={(o) => setDialog(o ? "driver" : null)}
      />
      <CreateVehicleDialog
        showTrigger={false}
        open={dialog === "vehicle"}
        onOpenChange={(o) => setDialog(o ? "vehicle" : null)}
      />
    </>
  );
}
