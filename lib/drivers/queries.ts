import type { ParseStatus } from "@prisma/client";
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

export interface DriverFileRow {
  id: string;
  originalName: string;
  uploadedAt: Date;
  parseStatus: ParseStatus;
  lastActivityAt: Date | null;
  coverageStart: Date | null;
  isProbableDuplicate: boolean;
}

export interface DriverDetail extends DriverRow {
  cardExpiryDate: Date | null;
  overspeedSessionCount: number;
  files: DriverFileRow[];
}

// Single-driver profile: identity, activity stats, and the card downloads
// (TachoFile rows keyed by card number) that fed this driver's data. Returns
// null for a missing id or one scoped to another company (tenant guard).
export async function getDriverDetail(
  companyId: number,
  id: string,
): Promise<DriverDetail | null> {
  const d = await prisma.driver.findFirst({
    where: { id, companyId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      cardNumber: true,
      cardExpiryDate: true,
      isStub: true,
      _count: { select: { sessions: true } },
      sessions: {
        orderBy: { startedAt: "desc" },
        take: 1,
        select: { startedAt: true },
      },
    },
  });
  if (!d) return null;

  const [overspeedSessionCount, files] = await Promise.all([
    prisma.drivingSession.count({ where: { companyId, driverId: id, hasOverspeed: true } }),
    d.cardNumber
      ? prisma.tachoFile.findMany({
          where: { companyId, cardNumber: d.cardNumber },
          orderBy: { uploadedAt: "desc" },
          select: {
            id: true,
            originalName: true,
            uploadedAt: true,
            parseStatus: true,
            lastActivityAt: true,
            coverageStart: true,
            isProbableDuplicate: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return {
    id: d.id,
    firstName: d.firstName,
    lastName: d.lastName,
    cardNumber: d.cardNumber,
    cardExpiryDate: d.cardExpiryDate,
    isStub: d.isStub,
    sessionCount: d._count.sessions,
    lastSessionAt: d.sessions[0]?.startedAt ?? null,
    overspeedSessionCount,
    files,
  };
}
