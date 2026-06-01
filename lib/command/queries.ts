import { prisma } from "@/lib/db/prisma";
import { driverLabel, vehicleLabel } from "@/lib/sessions/labels";

// One entry in the command palette's "Fahrzeuge" group. The driver subtitle is
// the most recent driver seen on that vehicle — a real association, not a guess.
export interface CommandVehicle {
  id: string;
  label: string;
  driver: string | null;
}

export async function getCommandVehicles(companyId: number): Promise<CommandVehicle[]> {
  const vehicles = await prisma.vehicle.findMany({
    where: { companyId },
    select: {
      id: true,
      registration: true,
      vuSerial: true,
      sessions: {
        orderBy: { startedAt: "desc" },
        take: 1,
        select: {
          startedAt: true,
          driver: { select: { firstName: true, lastName: true } },
        },
      },
    },
  });

  return vehicles
    .map((v) => ({
      id: v.id,
      label: vehicleLabel(v),
      driver: v.sessions[0]?.driver ? driverLabel(v.sessions[0].driver) : null,
      lastSeen: v.sessions[0]?.startedAt?.getTime() ?? 0,
    }))
    .filter((v) => v.label !== "—")
    .sort((a, b) => b.lastSeen - a.lastSeen)
    .map((v) => ({ id: v.id, label: v.label, driver: v.driver }));
}
