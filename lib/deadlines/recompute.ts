import type { DeadlineType } from "@prisma/client";
import { prisma } from "../db/prisma";
import { computeStatus } from "./compute";

// Recompute is per-company, not per-file: it derives each clock's basis from the
// CURRENT state of all files/vehicles, so callers ingest a batch and then call
// this once. Relative imports (not "@/") so the fixture loader can run it under
// tsx outside Next's module resolution.

export interface RecomputeSummary {
  driverCardDeadlines: number;
  driverCardExpiryDeadlines: number;
  vehicleMassStorageDeadlines: number;
  calibration57bDeadlines: number;
}

// Find-or-create the DeadlineTracker scoped to (type, vehicleId, driverId) and
// refresh its computed fields. Nullable FKs prevent a DB unique (Postgres treats
// NULLs as distinct), so we match via findFirst — `vehicleId: null` becomes IS NULL.
async function upsertDeadline(params: {
  companyId: number;
  type: DeadlineType;
  vehicleId: string | null;
  driverId: string | null;
  lastCompletedAt: Date | null;
  now: Date;
}): Promise<void> {
  const { companyId, type, vehicleId, driverId, lastCompletedAt, now } = params;
  const { status, nextDueAt, intervalDays } = computeStatus(type, lastCompletedAt, now);

  const existing = await prisma.deadlineTracker.findFirst({
    where: { companyId, type, vehicleId, driverId },
    select: { id: true },
  });

  const data = { lastCompletedAt, intervalDays, nextDueAt, status };

  if (existing) {
    await prisma.deadlineTracker.update({ where: { id: existing.id }, data });
  } else {
    await prisma.deadlineTracker.create({
      data: { companyId, type, vehicleId, driverId, ...data },
    });
  }
}

// Rebuild every deadline clock for a company from ground truth:
//  - driver-card download  → newest OK file per card number
//  - vehicle mass-storage  → newest OK file per VU serial
//  - §57b calibration      → the vehicle's manual calibration date (null → INCOMPLETE)
// All bases come from inside the .ddd (lastActivityAt) or a manual field, never
// an upload date.
export async function recomputeDeadlines(
  companyId: number,
  now: Date = new Date(),
): Promise<RecomputeSummary> {
  // --- driver-card download clocks ---
  const driverBases = await prisma.tachoFile.groupBy({
    by: ["cardNumber"],
    where: { companyId, parseStatus: "OK", cardNumber: { not: null } },
    _max: { lastActivityAt: true },
  });
  const drivers = await prisma.driver.findMany({
    where: { companyId, cardNumber: { not: null } },
    select: { id: true, cardNumber: true, cardExpiryDate: true },
  });
  const driverByCard = new Map(drivers.map((d) => [d.cardNumber, d.id]));

  let driverCardDeadlines = 0;
  for (const row of driverBases) {
    if (!row.cardNumber) continue;
    const driverId = driverByCard.get(row.cardNumber);
    if (!driverId) continue;
    await upsertDeadline({
      companyId,
      type: "DRIVER_CARD_DOWNLOAD",
      vehicleId: null,
      driverId,
      lastCompletedAt: row._max.lastActivityAt,
      now,
    });
    driverCardDeadlines++;
  }

  // --- driver-card expiry clocks ---
  // Fixed due date = the card's own expiry (decoded from the .ddd). Only drivers
  // with a known expiry get a row: unlike §57b there's no manual-entry path to
  // fix a missing one, so an INCOMPLETE row would be a dead end rather than a prompt.
  let driverCardExpiryDeadlines = 0;
  for (const d of drivers) {
    if (!d.cardExpiryDate) continue;
    await upsertDeadline({
      companyId,
      type: "DRIVER_CARD_EXPIRY",
      vehicleId: null,
      driverId: d.id,
      lastCompletedAt: d.cardExpiryDate,
      now,
    });
    driverCardExpiryDeadlines++;
  }

  // --- vehicle mass-storage clocks ---
  const vehicleBases = await prisma.tachoFile.groupBy({
    by: ["vuSerial"],
    where: { companyId, parseStatus: "OK", vuSerial: { not: null } },
    _max: { lastActivityAt: true },
  });
  const vehicles = await prisma.vehicle.findMany({
    where: { companyId },
    select: { id: true, vuSerial: true, calibrationDate57b: true },
  });
  const vehicleBySerial = new Map(
    vehicles.filter((v) => v.vuSerial).map((v) => [v.vuSerial, v.id]),
  );

  let vehicleMassStorageDeadlines = 0;
  for (const row of vehicleBases) {
    if (!row.vuSerial) continue;
    const vehicleId = vehicleBySerial.get(row.vuSerial);
    if (!vehicleId) continue;
    await upsertDeadline({
      companyId,
      type: "VEHICLE_MASS_STORAGE",
      vehicleId,
      driverId: null,
      lastCompletedAt: row._max.lastActivityAt,
      now,
    });
    vehicleMassStorageDeadlines++;
  }

  // --- §57b calibration clocks ---
  // Every vehicle gets a row even with no date, so the deadlines table can surface
  // the missing §57b entry as INCOMPLETE (amber) and prompt for it.
  let calibration57bDeadlines = 0;
  for (const v of vehicles) {
    await upsertDeadline({
      companyId,
      type: "CALIBRATION_57B",
      vehicleId: v.id,
      driverId: null,
      lastCompletedAt: v.calibrationDate57b,
      now,
    });
    calibration57bDeadlines++;
  }

  return {
    driverCardDeadlines,
    driverCardExpiryDeadlines,
    vehicleMassStorageDeadlines,
    calibration57bDeadlines,
  };
}
