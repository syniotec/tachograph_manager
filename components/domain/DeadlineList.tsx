"use client";

import type { DeadlineType } from "@prisma/client";
import {
  CalendarClock,
  CreditCard,
  HardDriveDownload,
  type LucideIcon,
  Wrench,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Calibration57bEditor } from "@/app/(app)/deadlines/Calibration57bForm";
import { StatusChip, deadlineStatusToVariant } from "@/components/domain/StatusChip";
import { buttonVariants } from "@/components/ui/button";
import { MS_PER_DAY } from "@/lib/deadlines/compute";
import { deadlineStatusLabel, deadlineTypeLabel } from "@/lib/deadlines/labels";
import type { DeadlineRow } from "@/lib/deadlines/queries";
import { formatDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<DeadlineType, LucideIcon> = {
  DRIVER_CARD_DOWNLOAD: CreditCard,
  DRIVER_CARD_EXPIRY: CalendarClock,
  VEHICLE_MASS_STORAGE: HardDriveDownload,
  CALIBRATION_57B: Wrench,
};

function countdown(t: Translate, due: Date | null, nowMs: number): string | null {
  if (!due) return null;
  const days = Math.floor((due.getTime() - nowMs) / MS_PER_DAY);
  if (days < 0) return t("countdown.daysAgo", { days: -days });
  if (days === 0) return t("countdown.today");
  return t("countdown.inDays", { days });
}

// A single entity's deadline rows (vehicle or driver profile), with the same
// inline §57b editor the /deadlines table uses — scoped here to at most one
// open row at a time since a profile page only ever has one §57b tracker.
export function DeadlineList({
  deadlines,
  subject,
  nowMs,
}: {
  deadlines: DeadlineRow[];
  subject: string;
  nowMs: number;
}) {
  const t = useTranslations();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <ul className="divide-y divide-border">
      {deadlines.map((d) => {
        const Icon = TYPE_ICON[d.type];
        const cd = countdown(t, d.nextDueAt, nowMs);
        const is57b = d.type === "CALIBRATION_57B" && Boolean(d.vehicleId);
        const open = openId === d.id;
        return (
          <li key={d.id} className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-medium">
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-md",
                    d.status === "INCOMPLETE"
                      ? "bg-status-incomplete/12 text-status-incomplete"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" strokeWidth={2} />
                </span>
                {deadlineTypeLabel(t, d.type)}
              </span>
              <StatusChip status={deadlineStatusToVariant(d.status)}>
                {deadlineStatusLabel(t, d.status)}
              </StatusChip>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 pl-9">
              <span className="flex flex-col gap-0.5">
                <span className="text-2xs tracking-wide text-muted-foreground uppercase">
                  {t("deadlines.colBasis")}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {d.lastCompletedAt ? formatDate(d.lastCompletedAt) : "—"}
                </span>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-2xs tracking-wide text-muted-foreground uppercase">
                  {t("deadlines.colDue")}
                </span>
                <span className="text-xs tabular-nums">
                  {d.nextDueAt ? formatDate(d.nextDueAt) : "—"}
                  {cd && <span className="ml-1.5 font-medium text-muted-foreground">{cd}</span>}
                </span>
              </span>
            </div>
            {is57b &&
              d.vehicleId &&
              (open ? (
                <div className="pl-9">
                  <Calibration57bEditor
                    vehicleId={d.vehicleId}
                    subject={subject}
                    lastCompletedAt={d.lastCompletedAt}
                    intervalDays={d.intervalDays}
                    nowMs={nowMs}
                    onClose={() => setOpenId(null)}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenId(d.id)}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-9 self-start")}
                >
                  <Wrench className="size-3.5" />
                  {t("deadlines.record57bDate")}
                </button>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
