import type { Prisma, ViolationSeverity } from "@prisma/client";
import { prisma } from "../db/prisma";

// Demo EU 561/2006 violation catalogue. Each type carries the article code the UI
// localizes (see lib/violations/labels.ts), a German fallback description, a pick
// weight (how common the infringement is), and the severities it plausibly lands
// in — so the by-type and by-severity charts stay realistically correlated
// (a missed daily rest skews severe; a late break stays minor).
interface ViolationType {
  code: string;
  description: string;
  weight: number;
  severities: ViolationSeverity[];
}

const VIOLATION_TYPES: ViolationType[] = [
  {
    code: "Art. 6 Abs. 1",
    description: "Überschreitung der täglichen Lenkzeit (über max. 10:00 Std.).",
    weight: 34,
    severities: ["MINOR", "SERIOUS", "SERIOUS", "VERY_SERIOUS"],
  },
  {
    code: "Art. 7",
    description: "Lenkzeitunterbrechung zu spät eingelegt (nach mehr als 4:30 Std.).",
    weight: 30,
    severities: ["MINOR", "MINOR", "SERIOUS"],
  },
  {
    code: "Art. 8 Abs. 2",
    description: "Tägliche Ruhezeit unterschritten (unter mind. 9:00 Std.).",
    weight: 20,
    severities: ["SERIOUS", "VERY_SERIOUS", "VERY_SERIOUS", "MOST_SERIOUS"],
  },
  {
    code: "Art. 6 Abs. 3",
    description: "Überschreitung der wöchentlichen Lenkzeit (über max. 56:00 Std.).",
    weight: 16,
    severities: ["SERIOUS", "VERY_SERIOUS", "VERY_SERIOUS", "MOST_SERIOUS"],
  },
];

const DAY_MS = 86_400_000;
const WINDOW_DAYS = 84; // 12 weeks of trend history

function rand(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function pickType(): ViolationType {
  const total = VIOLATION_TYPES.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  for (const t of VIOLATION_TYPES) {
    r -= t.weight;
    if (r <= 0) return t;
  }
  return VIOLATION_TYPES[0];
}
// Power-law index into a roster: a handful of repeat offenders dominate while the
// long tail has one or two — exp > 1 skews toward the low indices.
function offenderIndex(count: number, exp: number): number {
  return Math.min(count - 1, Math.floor(Math.pow(Math.random(), exp) * count));
}
// Fisher–Yates. The offender skew targets low indices, so shuffle the roster
// first — otherwise whichever row was created first (the real fixture driver /
// vehicle) would always be the worst offender, which reads oddly in a demo.
function shuffled<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Seed demo violations so the Verstöße screen has a fleet's worth of content to
// visualise before the real EU 561 engine exists. Spreads ~3 violations per
// driver across the fleet and the last 12 weeks, weighted so recent weeks and a
// few repeat offenders stand out (giving the trend and top-offender charts shape).
// Every row is isMock=true. Idempotent: wipes the previous demo set and regenerates.
export async function seedMockViolations(companyId: number): Promise<number> {
  const [drivers, vehicles, latestFile] = await Promise.all([
    prisma.driver.findMany({
      where: { companyId },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }),
    prisma.vehicle.findMany({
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

  await prisma.violation.deleteMany({ where: { companyId, isMock: true } });
  if (drivers.length === 0 || vehicles.length === 0) return 0;

  const end = latestFile?.lastActivityAt ?? new Date();
  const target = Math.min(220, Math.max(24, drivers.length * 3));
  const driverPool = shuffled(drivers);
  const vehiclePool = shuffled(vehicles);

  const rows: Prisma.ViolationCreateManyInput[] = [];
  for (let i = 0; i < target; i++) {
    const type = pickType();
    const severity = pick(type.severities);
    const driver = driverPool[offenderIndex(driverPool.length, 2.2)];
    const vehicle = vehiclePool[offenderIndex(vehiclePool.length, 2.0)];
    // Recency-biased day within the window (exp > 1 → more recent) plus a random
    // time-of-day, so the weekly trend rises toward now with organic noise.
    const dayFromEnd = Math.floor(Math.pow(Math.random(), 1.35) * WINDOW_DAYS);
    const occurredAt = new Date(end.getTime() - dayFromEnd * DAY_MS - rand(0, DAY_MS - 1));
    rows.push({
      companyId,
      driverId: driver.id,
      vehicleId: vehicle.id,
      occurredAt,
      code: type.code,
      description: type.description,
      severity,
      isMock: true,
    });
  }

  await prisma.violation.createMany({ data: rows });
  return rows.length;
}
