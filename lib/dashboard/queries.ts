import { prisma } from "@/lib/db/prisma";

// Headline numbers for the dashboard. Deadline status counts drive the
// compliance tiles; the fleet/activity counts give the at-a-glance scale.
export interface DashboardStats {
  vehicles: number;
  drivers: number;
  files: number;
  sessions: number;
  overspeedSessions: number;
  deadlines: { overdue: number; warning: number; incomplete: number; ok: number };
}

export async function getDashboardStats(companyId: number): Promise<DashboardStats> {
  const [vehicles, drivers, files, sessions, overspeedSessions, deadlineGroups] =
    await Promise.all([
      prisma.vehicle.count({ where: { companyId } }),
      prisma.driver.count({ where: { companyId } }),
      prisma.tachoFile.count({ where: { companyId } }),
      prisma.drivingSession.count({ where: { companyId } }),
      prisma.drivingSession.count({ where: { companyId, hasOverspeed: true } }),
      prisma.deadlineTracker.groupBy({
        by: ["status"],
        where: { companyId },
        _count: { _all: true },
      }),
    ]);

  const deadlines = { overdue: 0, warning: 0, incomplete: 0, ok: 0 };
  for (const g of deadlineGroups) {
    const n = g._count._all;
    if (g.status === "OVERDUE") deadlines.overdue = n;
    else if (g.status === "WARNING") deadlines.warning = n;
    else if (g.status === "INCOMPLETE") deadlines.incomplete = n;
    else if (g.status === "OK") deadlines.ok = n;
  }

  return { vehicles, drivers, files, sessions, overspeedSessions, deadlines };
}

// Driving sessions bucketed by weekday (index 0 = Mon … 6 = Sun) for the
// dashboard activity bars. Buckets every recorded session by the UTC weekday of
// its start — the .ddd timestamps are UTC, so this keeps server/client agreement
// and avoids a timezone-dependent shift. Counting happens in app code rather
// than SQL to stay portable across the (small) session volume per company.
export async function getSessionWeekdayCounts(companyId: number): Promise<number[]> {
  const rows = await prisma.drivingSession.findMany({
    where: { companyId },
    select: { startedAt: true },
  });

  const counts = [0, 0, 0, 0, 0, 0, 0]; // Mon..Sun
  for (const r of rows) {
    // getUTCDay(): 0 = Sun … 6 = Sat → shift so Monday is index 0.
    const idx = (r.startedAt.getUTCDay() + 6) % 7;
    counts[idx] += 1;
  }
  return counts;
}
