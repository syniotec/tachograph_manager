import type { ParseStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface VehicleRow {
  id: string;
  registration: string | null;
  vuSerial: string | null;
  vin: string | null;
  manufacturer: string | null;
  calibrationDate57b: Date | null;
  sessionCount: number;
  lastSessionAt: Date | null;
}

// Fleet roster for a company, most recently active first. Session counts come
// from the relation aggregate; the speed blob is never read.
export async function listVehicles(companyId: number): Promise<VehicleRow[]> {
  const vehicles = await prisma.vehicle.findMany({
    where: { companyId },
    select: {
      id: true,
      registration: true,
      vuSerial: true,
      vin: true,
      manufacturer: true,
      calibrationDate57b: true,
      _count: { select: { sessions: true } },
      sessions: {
        orderBy: { startedAt: "desc" },
        take: 1,
        select: { startedAt: true },
      },
    },
  });

  return vehicles
    .map((v) => ({
      id: v.id,
      registration: v.registration,
      vuSerial: v.vuSerial,
      vin: v.vin,
      manufacturer: v.manufacturer,
      calibrationDate57b: v.calibrationDate57b,
      sessionCount: v._count.sessions,
      lastSessionAt: v.sessions[0]?.startedAt ?? null,
    }))
    .sort((a, b) => {
      const at = a.lastSessionAt?.getTime() ?? 0;
      const bt = b.lastSessionAt?.getTime() ?? 0;
      return bt - at;
    });
}

export interface VehicleFileRow {
  id: string;
  originalName: string;
  uploadedAt: Date;
  parseStatus: ParseStatus;
  lastActivityAt: Date | null;
  coverageStart: Date | null;
  isProbableDuplicate: boolean;
  workshopCardNumber: string | null;
  operatorName: string | null;
}

export interface VehicleDetail extends VehicleRow {
  overspeedSessionCount: number;
  files: VehicleFileRow[];
}

// Single-vehicle profile: identity, activity stats, and the mass-storage
// downloads (TachoFile rows keyed by VU serial) that fed this vehicle's data.
// Returns null for a missing id or one scoped to another company (tenant guard).
export async function getVehicleDetail(
  companyId: number,
  id: string,
): Promise<VehicleDetail | null> {
  const v = await prisma.vehicle.findFirst({
    where: { id, companyId },
    select: {
      id: true,
      registration: true,
      vuSerial: true,
      vin: true,
      manufacturer: true,
      calibrationDate57b: true,
      _count: { select: { sessions: true } },
      sessions: {
        orderBy: { startedAt: "desc" },
        take: 1,
        select: { startedAt: true },
      },
    },
  });
  if (!v) return null;

  const [overspeedSessionCount, files] = await Promise.all([
    prisma.drivingSession.count({ where: { companyId, vehicleId: id, hasOverspeed: true } }),
    v.vuSerial
      ? prisma.tachoFile.findMany({
          where: { companyId, vuSerial: v.vuSerial },
          orderBy: { uploadedAt: "desc" },
          select: {
            id: true,
            originalName: true,
            uploadedAt: true,
            parseStatus: true,
            lastActivityAt: true,
            coverageStart: true,
            isProbableDuplicate: true,
            workshopCardNumber: true,
            operatorName: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return {
    id: v.id,
    registration: v.registration,
    vuSerial: v.vuSerial,
    vin: v.vin,
    manufacturer: v.manufacturer,
    calibrationDate57b: v.calibrationDate57b,
    sessionCount: v._count.sessions,
    lastSessionAt: v.sessions[0]?.startedAt ?? null,
    overspeedSessionCount,
    files,
  };
}
