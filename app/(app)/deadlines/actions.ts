"use server";

import { revalidatePath } from "next/cache";
import { recomputeDeadlines } from "@/lib/deadlines/recompute";
import { prisma } from "@/lib/db/prisma";

// Pilot tenant (see lib/auth/session.ts); swapped for the signed-in user's
// companyId once Supabase auth lands.
const COMPANY_ID = 1;

export interface Calibration57bState {
  ok?: boolean;
  error?: string;
}

// Manual §57b calibration-date entry — the one deadline basis that isn't read
// from a .ddd. Stores the date on the Vehicle, then recomputes so the §57b clock
// flips from INCOMPLETE to its OK/WARNING/OVERDUE countdown.
export async function setCalibration57b(
  _prev: Calibration57bState,
  formData: FormData,
): Promise<Calibration57bState> {
  const vehicleId = String(formData.get("vehicleId") ?? "");
  const dateStr = String(formData.get("date") ?? "");

  if (!vehicleId) return { error: "deadlines.form.errorVehicleMissing" };
  if (!dateStr) return { error: "deadlines.form.errorDateMissing" };

  // <input type="date"> yields YYYY-MM-DD; pin to UTC midnight so the stored
  // instant matches what the user picked regardless of server timezone.
  const date = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return { error: "deadlines.form.errorDateInvalid" };

  // Tenant guard: never touch a vehicle outside this company.
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, companyId: COMPANY_ID },
    select: { id: true },
  });
  if (!vehicle) return { error: "deadlines.form.errorVehicleNotFound" };

  await prisma.vehicle.update({
    where: { id: vehicleId },
    data: { calibrationDate57b: date },
  });

  await recomputeDeadlines(COMPANY_ID);
  revalidatePath("/deadlines");
  return { ok: true };
}
