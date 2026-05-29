import type { ViolationSeverity } from "@prisma/client";
import { prisma } from "../db/prisma";

interface MockSpec {
  code: string;
  description: string;
  severity: ViolationSeverity;
  /** Days before the newest real activity date, so demo dates line up with the
   *  loaded sessions rather than "today". */
  daysAgo: number;
}

// Plausible EU 561/2006 driving-and-rest-time infringements. These are
// placeholders until a real rule engine reads the activity blocks; the UI flags
// them as demo data.
const MOCK_VIOLATIONS: MockSpec[] = [
  {
    code: "Art. 6 Abs. 1",
    description: "Überschreitung der täglichen Lenkzeit (10:45 statt max. 10:00 Std.).",
    severity: "SERIOUS",
    daysAgo: 0,
  },
  {
    code: "Art. 7",
    description: "Lenkzeitunterbrechung zu spät eingelegt (nach 5:10 statt 4:30 Std.).",
    severity: "MINOR",
    daysAgo: 1,
  },
  {
    code: "Art. 8 Abs. 2",
    description: "Tägliche Ruhezeit unterschritten (8:30 statt mind. 9:00 Std.).",
    severity: "VERY_SERIOUS",
    daysAgo: 1,
  },
  {
    code: "Art. 6 Abs. 3",
    description: "Überschreitung der wöchentlichen Lenkzeit (58:20 statt max. 56:00 Std.).",
    severity: "MOST_SERIOUS",
    daysAgo: 3,
  },
];

// Seed demo violations so the Verstöße screen has content before the real EU 561
// engine exists. Every row is isMock=true. Idempotent: deterministic ids +
// upsert, so re-running refreshes in place rather than duplicating.
export async function seedMockViolations(companyId: number): Promise<number> {
  const [driver, vehicle, latestFile] = await Promise.all([
    prisma.driver.findFirst({
      where: { companyId },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }),
    prisma.vehicle.findFirst({
      where: { companyId },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }),
    prisma.tachoFile.findFirst({
      where: { companyId, parseStatus: "OK", lastActivityAt: { not: null } },
      orderBy: { lastActivityAt: "desc" },
      select: { lastActivityAt: true },
    }),
  ]);

  const anchor = latestFile?.lastActivityAt ?? new Date();

  let count = 0;
  for (let i = 0; i < MOCK_VIOLATIONS.length; i++) {
    const m = MOCK_VIOLATIONS[i];
    const id = `mock-violation-${companyId}-${i + 1}`;
    const occurredAt = new Date(anchor.getTime() - m.daysAgo * 86_400_000);
    const data = {
      companyId,
      driverId: driver?.id ?? null,
      vehicleId: vehicle?.id ?? null,
      occurredAt,
      code: m.code,
      description: m.description,
      severity: m.severity,
      isMock: true,
    };
    await prisma.violation.upsert({ where: { id }, create: { id, ...data }, update: data });
    count++;
  }
  return count;
}
