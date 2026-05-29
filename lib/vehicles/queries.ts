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
