"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { recomputeDeadlines } from "@/lib/deadlines/recompute";
import { prisma } from "@/lib/db/prisma";
import { VU_SERIAL_RE } from "@/lib/ddd/types";

// Pilot tenant (see lib/auth/session.ts); swapped for the signed-in user's
// companyId once Supabase auth lands.
const COMPANY_ID = 1;

export interface VehicleEditState {
  ok?: boolean;
  error?: string;
}

function cleanStr(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
}

// Manual edit of a vehicle's master data. Registration/VIN/manufacturer are plain
// field updates; the VU serial (device identifier) is the identity key that links
// download history and drives the mass-storage clock, so correcting it cascades
// to the denormalized TachoFile.vuSerial and triggers a recompute.
export async function updateVehicle(
  _prev: VehicleEditState,
  formData: FormData,
): Promise<VehicleEditState> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "vehicles.edit.errorMissing" };

  const registration = cleanStr(formData.get("registration"));
  const vin = cleanStr(formData.get("vin"));
  const manufacturer = cleanStr(formData.get("manufacturer"));
  const serialRaw = cleanStr(formData.get("vuSerial"));
  const vuSerial = serialRaw ? serialRaw.toUpperCase() : null;

  if (vuSerial && !VU_SERIAL_RE.test(vuSerial)) {
    return { error: "vehicles.edit.errorSerialFormat" };
  }

  // Tenant guard: never touch a vehicle outside this company.
  const vehicle = await prisma.vehicle.findFirst({
    where: { id, companyId: COMPANY_ID },
    select: { id: true, vuSerial: true },
  });
  if (!vehicle) return { error: "vehicles.edit.errorNotFound" };

  const serialChanged = vuSerial !== vehicle.vuSerial;

  // Collision guard: another vehicle already holds the target serial.
  if (vuSerial && serialChanged) {
    const clash = await prisma.vehicle.findFirst({
      where: { companyId: COMPANY_ID, vuSerial, id: { not: id } },
      select: { id: true },
    });
    if (clash) return { error: "vehicles.edit.errorSerialTaken" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.vehicle.update({
        where: { id },
        data: { registration, vin, manufacturer, vuSerial },
      });
      // Keep the denormalized download history linked when the serial is
      // corrected (both old and new present) so deadline recompute still matches.
      if (vehicle.vuSerial && vuSerial && serialChanged) {
        await tx.tachoFile.updateMany({
          where: { companyId: COMPANY_ID, vuSerial: vehicle.vuSerial },
          data: { vuSerial },
        });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "vehicles.edit.errorSerialTaken" };
    }
    throw e;
  }

  // A changed serial moves the mass-storage clock; recompute and revalidate the
  // whole shell — vehicle plates and serials surface across many screens.
  await recomputeDeadlines(COMPANY_ID);
  revalidatePath("/", "layout");
  return { ok: true };
}

export interface VehicleCreateState {
  ok?: boolean;
  error?: string;
  /** Id of the freshly created vehicle, so the UI can navigate to its profile. */
  id?: string;
}

// Manually create a vehicle (the "New vehicle" flow), for vehicles not yet seen
// in any mass-storage download. Mirrors updateVehicle's validation: the VU serial
// (device identifier) is format-checked and collision-guarded — it's the unique
// identity key that links downloads and drives the mass-storage clock. We require
// at least a registration or a serial so the flow never creates an empty ghost
// row. §57b is left to the profile/deadline editor (it has no .ddd basis).
export async function createVehicle(
  _prev: VehicleCreateState,
  formData: FormData,
): Promise<VehicleCreateState> {
  const registration = cleanStr(formData.get("registration"));
  const vin = cleanStr(formData.get("vin"));
  const manufacturer = cleanStr(formData.get("manufacturer"));
  const serialRaw = cleanStr(formData.get("vuSerial"));
  const vuSerial = serialRaw ? serialRaw.toUpperCase() : null;

  if (!registration && !vuSerial && !vin) {
    return { error: "vehicles.create.errorEmpty" };
  }

  if (vuSerial && !VU_SERIAL_RE.test(vuSerial)) {
    return { error: "vehicles.edit.errorSerialFormat" };
  }

  // Collision guard: the VU serial is unique per company.
  if (vuSerial) {
    const clash = await prisma.vehicle.findFirst({
      where: { companyId: COMPANY_ID, vuSerial },
      select: { id: true },
    });
    if (clash) return { error: "vehicles.edit.errorSerialTaken" };
  }

  let created: { id: string };
  try {
    created = await prisma.vehicle.create({
      data: { companyId: COMPANY_ID, registration, vin, manufacturer, vuSerial },
      select: { id: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "vehicles.edit.errorSerialTaken" };
    }
    throw e;
  }

  await recomputeDeadlines(COMPANY_ID);
  revalidatePath("/", "layout");
  return { ok: true, id: created.id };
}
