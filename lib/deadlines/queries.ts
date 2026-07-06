import type { DeadlineStatus, DeadlineType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

// One row in the deadlines table. The FK that's set determines the "subject":
// driver-card rows carry a driver, vehicle/§57b rows carry a vehicle.
export interface DeadlineRow {
  id: string;
  type: DeadlineType;
  status: DeadlineStatus;
  lastCompletedAt: Date | null;
  nextDueAt: Date | null;
  intervalDays: number;
  vehicleId: string | null;
  driverId: string | null;
  vehicle: { registration: string | null; vuSerial: string | null } | null;
  driver: {
    firstName: string | null;
    lastName: string | null;
    isStub: boolean;
    cardNumber: string | null;
  } | null;
}

// Worst-first: the urgent compliance gaps belong at the top of the table.
const STATUS_RANK: Record<DeadlineStatus, number> = {
  OVERDUE: 0,
  WARNING: 1,
  INCOMPLETE: 2,
  OK: 3,
};

export async function listDeadlines(companyId: number): Promise<DeadlineRow[]> {
  const rows = await prisma.deadlineTracker.findMany({
    where: { companyId },
    select: {
      id: true,
      type: true,
      status: true,
      lastCompletedAt: true,
      nextDueAt: true,
      intervalDays: true,
      vehicleId: true,
      driverId: true,
      vehicle: { select: { registration: true, vuSerial: true } },
      driver: { select: { firstName: true, lastName: true, isStub: true, cardNumber: true } },
    },
  });

  // Sort in app code: status priority first, then soonest due (nulls last).
  return rows.sort((a, b) => {
    const byStatus = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (byStatus !== 0) return byStatus;
    const aDue = a.nextDueAt?.getTime() ?? Number.POSITIVE_INFINITY;
    const bDue = b.nextDueAt?.getTime() ?? Number.POSITIVE_INFINITY;
    return aDue - bDue;
  });
}
