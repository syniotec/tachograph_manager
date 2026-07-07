"use client";

import { Popover } from "@base-ui/react/popover";
import {
  Bell,
  CalendarClock,
  Check,
  FileCheck,
  Gauge,
  HardDriveDownload,
  IdCard,
  LayoutGrid,
  type LucideIcon,
  Wrench,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Role } from "@/lib/auth/roles";
import type { CommandVehicle } from "@/lib/command/queries";
import type {
  NotificationFeed,
  NotificationIcon,
  NotificationItem,
  NotificationTone,
} from "@/lib/notifications/queries";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./CommandPalette";

const NOTIF_ICON: Record<NotificationIcon, LucideIcon> = {
  "hard-drive-download": HardDriveDownload,
  "id-card": IdCard,
  "calendar-clock": CalendarClock,
  wrench: Wrench,
  gauge: Gauge,
  "file-check": FileCheck,
};

const TONE_TILE: Record<NotificationTone, string> = {
  overdue: "bg-status-overdue/12 text-status-overdue",
  pending: "bg-status-pending/12 text-status-pending",
  incomplete: "bg-status-incomplete/12 text-status-incomplete",
  ok: "bg-status-ok/12 text-status-ok",
};

export function HeaderActions({
  notifications,
  vehicles,
  role,
}: {
  notifications: NotificationFeed;
  vehicles: CommandVehicle[];
  role: Role;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  // "Read" is an ephemeral, session-only UI state — we never write a synthetic
  // read flag back to the database.
  const [readAll, setReadAll] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // ⌘K / Ctrl+K toggles the command palette from anywhere in the app.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const unreadCount = readAll ? 0 : notifications.unreadCount;

  function openItem(item: NotificationItem) {
    setNotifOpen(false);
    router.push(item.href);
  }

  return (
    <>
      <Popover.Root open={notifOpen} onOpenChange={setNotifOpen}>
        <Popover.Trigger
          aria-label={t("header.notifications")}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "relative hidden cursor-pointer sm:inline-flex",
          )}
        >
          <Bell className="size-4.5" strokeWidth={2} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[0.5625rem] font-semibold text-white tabular-nums">
              {unreadCount}
            </span>
          )}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
            <Popover.Popup className="w-[min(22rem,calc(100vw-1.5rem))] origin-[var(--transform-origin)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl outline-none">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  {t("header.notifications")}
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-brand px-1.5 text-2xs font-semibold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setReadAll(true)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Check className="size-3.5" strokeWidth={2} />
                    {t("header.markAllRead")}
                  </button>
                )}
              </div>

              {notifications.items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  {t("header.noNotifications")}
                </p>
              ) : (
                <ul className="max-h-96 divide-y divide-border overflow-auto">
                  {notifications.items.map((item) => {
                    const Icon = NOTIF_ICON[item.icon];
                    const showDot = item.unread && !readAll;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => openItem(item)}
                          className="flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
                        >
                          <span
                            className={cn(
                              "mt-0.5 grid size-7 shrink-0 place-items-center rounded-md",
                              TONE_TILE[item.tone],
                            )}
                          >
                            <Icon className="size-4" strokeWidth={2} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span
                              className={cn(
                                "text-sm",
                                item.tone === "ok" && "text-muted-foreground",
                              )}
                            >
                              <span
                                className={cn(
                                  "font-medium",
                                  item.tone === "ok" && "text-foreground",
                                )}
                              >
                                {item.title}
                              </span>
                              {item.subject && ` · ${item.subject}`}
                            </span>
                            <span className="text-2xs text-muted-foreground">{item.meta}</span>
                          </span>
                          {showDot && (
                            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  router.push("/deadlines");
                }}
                className="block w-full cursor-pointer border-t border-border px-4 py-2.5 text-center text-xs font-medium text-brand transition-colors hover:bg-muted/40"
              >
                {t("header.showAllDeadlines")}
              </button>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      <Button
        variant="ghost"
        size="icon"
        aria-label={t("header.openCommandPalette")}
        title={t("header.commandPaletteHint")}
        onClick={() => setPaletteOpen(true)}
      >
        <LayoutGrid className="size-4.5" strokeWidth={2} />
      </Button>

      {paletteOpen && (
        <CommandPalette
          onClose={() => setPaletteOpen(false)}
          vehicles={vehicles}
          role={role}
        />
      )}
    </>
  );
}
