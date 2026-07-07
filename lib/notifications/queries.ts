import type { DeadlineType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { daysUntil } from "@/lib/deadlines/compute";
import { deadlineTypeLabel } from "@/lib/deadlines/labels";
import { listDeadlines } from "@/lib/deadlines/queries";
import { formatDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/config";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";
import { listSessions } from "@/lib/sessions/queries";

// String-keyed icon so the feed stays serializable across the server→client
// boundary (Lucide components are functions and can't be passed as props). The
// HeaderActions client island maps each key back to a real icon.
export type NotificationIcon =
  | "hard-drive-download"
  | "id-card"
  | "calendar-clock"
  | "wrench"
  | "gauge"
  | "file-check";

export type NotificationTone = "overdue" | "pending" | "incomplete" | "ok";

export interface NotificationItem {
  id: string;
  tone: NotificationTone;
  icon: NotificationIcon;
  title: string;
  subject: string | null;
  meta: string;
  href: string;
  /** Drives the brand unread dot and the bell badge count. */
  unread: boolean;
}

export interface NotificationFeed {
  items: NotificationItem[];
  unreadCount: number;
}

const DEADLINE_ICON: Record<DeadlineType, NotificationIcon> = {
  DRIVER_CARD_DOWNLOAD: "id-card",
  DRIVER_CARD_EXPIRY: "calendar-clock",
  VEHICLE_MASS_STORAGE: "hard-drive-download",
  CALIBRATION_57B: "wrench",
};

// Relative phrase for a past due date — `days` is the (negative) countdown, so
// we report the elapsed magnitude.
function overdueText(t: Translate, days: number): string {
  const n = Math.abs(days);
  if (n === 0) return t("countdown.dueToday");
  return t("countdown.daysAgo", { days: n });
}

function dueSoonText(t: Translate, days: number): string {
  if (days <= 0) return t("countdown.dueToday");
  return t("countdown.daysLeft", { days });
}

// Everything here is derived from real rows — non-OK compliance deadlines, the
// most recent overspeed sessions, and the latest successful import. No synthetic
// notifications: an empty fleet produces an empty feed.
export async function getNotifications(
  companyId: number,
  t: Translate,
): Promise<NotificationFeed> {
  const now = new Date();
  const [deadlines, sessions, latestFile] = await Promise.all([
    listDeadlines(companyId),
    listSessions(companyId),
    prisma.tachoFile.findFirst({
      where: { companyId, parseStatus: "OK" },
      orderBy: { uploadedAt: "desc" },
      select: {
        id: true,
        originalName: true,
        uploadedAt: true,
        _count: { select: { sessions: true } },
      },
    }),
  ]);

  const items: NotificationItem[] = [];

  // Worst-first compliance gaps (listDeadlines already ranks them); cap so the
  // dropdown stays scannable.
  for (const d of deadlines.filter((x) => x.status !== "OK").slice(0, 5)) {
    const label = deadlineTypeLabel(t, d.type);
    const subject = d.driver ? driverLabel(d.driver) : vehicleLabel(d.vehicle);
    let tone: NotificationTone;
    let title: string;
    let meta: string;

    if (d.status === "OVERDUE" && d.nextDueAt) {
      tone = "overdue";
      title = t("notifications.overdueTitle", { label });
      meta = t("notifications.metaWasDue", {
        date: formatDate(d.nextDueAt),
        rel: overdueText(t, daysUntil(d.nextDueAt, now)),
      });
    } else if (d.status === "WARNING" && d.nextDueAt) {
      tone = "pending";
      title = t("notifications.dueSoonTitle", { label });
      meta = t("notifications.metaDueOn", {
        date: formatDate(d.nextDueAt),
        rel: dueSoonText(t, daysUntil(d.nextDueAt, now)),
      });
    } else {
      tone = "incomplete";
      title = t("notifications.missingDateTitle", { label });
      meta = t("notifications.metaRecordDate");
    }

    items.push({
      id: `deadline-${d.id}`,
      tone,
      icon: DEADLINE_ICON[d.type],
      title,
      subject,
      meta,
      href: "/deadlines",
      unread: true,
    });
  }

  // Sessions are already newest-first; surface the latest few overspeed events.
  for (const s of sessions.filter((x) => x.hasOverspeed).slice(0, 3)) {
    items.push({
      id: `overspeed-${s.id}`,
      tone: "overdue",
      icon: "gauge",
      title: t("notifications.newOverspeed"),
      subject: vehicleLabel(s.vehicle),
      meta: `${s.maxSpeedKmh} km/h · ${formatDate(s.startedAt)}`,
      href: `/sessions/${s.id}`,
      unread: true,
    });
  }

  // A read, low-priority confirmation that ingest succeeded — no unread dot.
  if (latestFile) {
    items.push({
      id: `import-${latestFile.id}`,
      tone: "ok",
      icon: "file-check",
      title: t("notifications.importComplete"),
      subject: t("notifications.tripCount", { count: latestFile._count.sessions }),
      meta: `${latestFile.originalName} · ${formatDate(latestFile.uploadedAt)}`,
      href: "/sessions",
      unread: false,
    });
  }

  return { items, unreadCount: items.filter((i) => i.unread).length };
}
