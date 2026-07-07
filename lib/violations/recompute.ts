import type { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma";
import { computeViolations, type FeederSession } from "./engine";

// Relative imports (not "@/") so the seed/compute script can run this under tsx
// outside Next's module resolution — same convention as deadlines/recompute.ts.

export interface ViolationRecomputeSummary {
  driversAnalyzed: number;
  violations: number;
}

// Derive every EU 561 violation for a company from the CURRENT set of driving
// sessions and replace the stored rows. Per-company (not per-file) because the
// weekly/daily limits span files: callers ingest a batch, then call this once.
//
// Sessions without a driver can't be attributed, so they're skipped. Each
// violation's vehicle is resolved from its anchoring episode (null for aggregate
// day/week violations that span several vehicles).
export async function recomputeViolations(companyId: number): Promise<ViolationRecomputeSummary> {
  const sessions = await prisma.drivingSession.findMany({
    where: { companyId, driverId: { not: null } },
    select: { id: true, driverId: true, vehicleId: true, startedAt: true, endedAt: true },
    orderBy: { startedAt: "asc" },
  });

  const byDriver = new Map<string, FeederSession[]>();
  const vehicleOf = new Map<string, string | null>();
  for (const s of sessions) {
    if (!s.driverId) continue;
    vehicleOf.set(s.id, s.vehicleId);
    const list = byDriver.get(s.driverId) ?? [];
    list.push({ id: s.id, startedAt: s.startedAt, endedAt: s.endedAt });
    byDriver.set(s.driverId, list);
  }

  const rows: Prisma.ViolationCreateManyInput[] = [];
  for (const [driverId, driverSessions] of byDriver) {
    for (const v of computeViolations(driverSessions)) {
      rows.push({
        companyId,
        driverId,
        vehicleId: v.sessionId ? (vehicleOf.get(v.sessionId) ?? null) : null,
        sessionId: v.sessionId,
        occurredAt: v.occurredAt,
        code: v.code,
        category: v.category,
        description: v.description,
        severity: v.severity,
        liableParty: v.liableParty,
        fineEur: v.fineEur,
        isMock: false,
      });
    }
  }

  // Violations are fully derived, so replace the whole set atomically.
  await prisma.$transaction([
    prisma.violation.deleteMany({ where: { companyId } }),
    prisma.violation.createMany({ data: rows }),
  ]);

  return { driversAnalyzed: byDriver.size, violations: rows.length };
}
