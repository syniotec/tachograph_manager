import type { ViolationSeverity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface ViolationRow {
  id: string;
  occurredAt: Date;
  code: string;
  description: string;
  severity: ViolationSeverity;
  isMock: boolean;
  driver: { firstName: string | null; lastName: string | null; isStub: boolean } | null;
  vehicle: { registration: string | null; vuSerial: string | null } | null;
}

export async function listViolations(companyId: number): Promise<ViolationRow[]> {
  return prisma.violation.findMany({
    where: { companyId },
    orderBy: { occurredAt: "desc" },
    select: {
      id: true,
      occurredAt: true,
      code: true,
      description: true,
      severity: true,
      isMock: true,
      driver: { select: { firstName: true, lastName: true, isStub: true } },
      vehicle: { select: { registration: true, vuSerial: true } },
    },
  });
}
