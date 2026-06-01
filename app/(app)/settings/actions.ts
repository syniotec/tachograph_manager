"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";

// Pilot tenant (see lib/auth/session.ts); swapped for the signed-in user's
// companyId once Supabase auth lands.
const COMPANY_ID = 1;

export interface ResetState {
  ok?: boolean;
  error?: string;
}

// Wipes everything produced from uploaded .ddd files for this company so the app
// can be presented from a clean slate. Company and Users are kept — only ingested
// records are removed. Deletes children before parents so FK constraints hold.
//
// Demo violations (isMock: true) are deliberately preserved so the Violations
// screen still illustrates the feature after a reset; only real (isMock: false)
// violations are removed. The mock rows' driver/vehicle FKs are ON DELETE SET
// NULL, so wiping drivers/vehicles nulls those references without deleting the row.
export async function resetCompanyData(): Promise<ResetState> {
  const where = { companyId: COMPANY_ID };

  await prisma.$transaction([
    prisma.violation.deleteMany({ where: { ...where, isMock: false } }),
    prisma.deadlineTracker.deleteMany({ where }),
    prisma.drivingSession.deleteMany({ where }),
    prisma.tachoFile.deleteMany({ where }),
    prisma.vehicle.deleteMany({ where }),
    prisma.driver.deleteMany({ where }),
  ]);

  // Every screen reads sessions/deadlines, so refresh the whole app shell.
  revalidatePath("/", "layout");
  return { ok: true };
}
