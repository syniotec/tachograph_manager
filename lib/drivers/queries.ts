import { prisma } from "@/lib/db/prisma";

export interface DriverRow {
  id: string;
  firstName: string | null;
  lastName: string | null;
  cardNumber: string | null;
  isStub: boolean;
  sessionCount: number;
  lastSessionAt: Date | null;
}

// Roster of drivers for a company. Real (linked) drivers sort ahead of stubs;
// within each group, most recently active first. Session counts come from the
// relation aggregate so no blob is ever touched.
export async function listDrivers(companyId: number): Promise<DriverRow[]> {
  const drivers = await prisma.driver.findMany({
    where: { companyId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      cardNumber: true,
      isStub: true,
      _count: { select: { sessions: true } },
      sessions: {
        orderBy: { startedAt: "desc" },
        take: 1,
        select: { startedAt: true },
      },
    },
  });

  return drivers
    .map((d) => ({
      id: d.id,
      firstName: d.firstName,
      lastName: d.lastName,
      cardNumber: d.cardNumber,
      isStub: d.isStub,
      sessionCount: d._count.sessions,
      lastSessionAt: d.sessions[0]?.startedAt ?? null,
    }))
    .sort((a, b) => {
      if (a.isStub !== b.isStub) return a.isStub ? 1 : -1;
      const at = a.lastSessionAt?.getTime() ?? 0;
      const bt = b.lastSessionAt?.getTime() ?? 0;
      return bt - at;
    });
}
