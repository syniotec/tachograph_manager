import { randomUUID } from "node:crypto";
import { ParseStatus, type Prisma } from "@prisma/client";
import { prisma } from "../lib/db/prisma";
import { recomputeDeadlines } from "../lib/deadlines/recompute";
import { OVERSPEED_KMH } from "../lib/ddd/types";

// Simulates a fleet at scale — as if 50 drivers' cards and 30 vehicles' mass
// storage had actually been downloaded over the past several months — so the
// dashboard, /deadlines, /drivers, /vehicles and /sessions screens are
// demoable with realistic volume instead of the 1 driver / 1 vehicle from the
// two real fixture files. Re-runnable: every mock row is tagged (card numbers
// start with "ZZ", VU serials start with "DU99"/"DW99") so a re-run wipes and
// regenerates the mock subset without touching the real fixture-ingested data.
const COMPANY_ID = 1;
const DRIVER_COUNT = 50;
const VEHICLE_COUNT = 30;
const DAY_MS = 86_400_000;

const MOCK_CARD_PREFIX = "ZZ"; // reserved 2-letter marker, not a real ISO country code
const MOCK_VU_PREFIXES = ["DU99", "DW99"]; // reserved marker within the D[UW]+14-digit format

const FIRST_NAMES = [
  "Michael", "Andreas", "Thomas", "Stefan", "Frank", "Uwe", "Jürgen", "Klaus",
  "Peter", "Wolfgang", "Ralf", "Dirk", "Torsten", "Sven", "Marco", "Ahmet",
  "Ishak", "Vlad", "Samim", "Jeton", "Mohamad", "Kamil", "André", "Udo",
  "Hans", "Dennis", "Kevin", "Jeffrey", "Rafal", "Bozidar",
];
const LAST_NAMES = [
  "Bulwin", "Apetroaie", "Brausen", "Vergossen", "Stocks", "Siede", "Peters",
  "Sell", "Brandt", "Höhl", "Zierden", "Trautner", "Cazacu", "Bayazed",
  "Yorulmaz", "Yousif", "Haziri", "Aliaj", "Wagner", "Schmidt", "Fischer",
  "Weber", "Becker", "Hoffmann", "Schulz", "Koch", "Richter", "Klein",
  "Wolf", "Neumann",
];
const MANUFACTURERS = [
  "MAN Truck & Bus SE",
  "Mercedes-Benz AG",
  "Volvo Trucks",
  "Scania AB",
  "DAF Trucks N.V.",
  "IVECO S.p.A.",
  "Renault Trucks",
];
const PLATE_PREFIXES = ["MH", "D", "NE", "HS", "B", "HH", "K", "F", "S", "M", "DO", "DU", "E"];
const VIN_CHARS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789"; // no I, O, Q

function rand(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function mockCardNumber(i: number): string {
  return `${MOCK_CARD_PREFIX}${String(i).padStart(14, "0")}`;
}
function mockVuSerial(i: number): string {
  const letter = i % 2 === 0 ? "U" : "W";
  return `D${letter}99${String(i).padStart(12, "0")}`;
}
function mockVin(i: number): string {
  let mid = "";
  for (let k = 0; k < 11; k++) mid += VIN_CHARS[rand(0, VIN_CHARS.length - 1)];
  return `WDB${mid}${String(i).padStart(3, "0")}`;
}
function mockPlate(i: number): string {
  const prefix = PLATE_PREFIXES[i % PLATE_PREFIXES.length];
  const l1 = String.fromCharCode(65 + ((i * 7) % 26));
  const l2 = String.fromCharCode(65 + ((i * 13 + 3) % 26));
  return `${prefix} ${l1}${l2} ${100 + i}`;
}

// Picks a status bucket by index so the final ~25/25/50 split of overdue /
// warning / ok is deterministic and varied across the fleet, then derives a
// "last completed X days ago" offset that actually lands in that bucket
// against the real compute.ts state machine (interval + warning window).
function pickStatus4(i: number): "OVERDUE" | "WARNING" | "OK" {
  const b = i % 4;
  if (b === 0) return "OVERDUE";
  if (b === 1) return "WARNING";
  return "OK";
}
function pickCalibStatus(i: number): "NULL" | "OVERDUE" | "WARNING" | "OK" {
  const b = i % 5;
  if (b === 0) return "NULL";
  if (b === 1) return "OVERDUE";
  if (b === 2) return "WARNING";
  return "OK";
}
function offsetForStatus(
  status: "OVERDUE" | "WARNING" | "OK",
  intervalDays: number,
  warningDays: number,
): number {
  if (status === "OVERDUE") return rand(intervalDays + 5, intervalDays + 120);
  if (status === "WARNING") return rand(intervalDays - warningDays + 1, intervalDays - 1);
  return rand(1, Math.max(1, intervalDays - warningDays - 1));
}

// Card-expiry is a fixed future due date (interval 0, 60-day warning window in
// compute.ts). Cards are valid ~5 years, so OK dates sit well in the future;
// WARNING lands inside the 60-day window and OVERDUE is already expired, so the
// DRIVER_CARD_EXPIRY deadline is demoable across every status bucket.
const CARD_EXPIRY_WARNING_DAYS = 60;
function expiryForStatus(status: "OVERDUE" | "WARNING" | "OK", nowMs: number): Date {
  if (status === "OVERDUE") return new Date(nowMs - rand(1, 120) * DAY_MS);
  if (status === "WARNING") return new Date(nowMs + rand(0, CARD_EXPIRY_WARNING_DAYS) * DAY_MS);
  return new Date(nowMs + rand(CARD_EXPIRY_WARNING_DAYS + 30, 5 * 365) * DAY_MS);
}

// One byte per second: a mean-reverting wobble around avgTarget (an
// Ornstein–Uhlenbeck-style walk — a small random jitter plus a gentle pull back
// toward the target), with an occasional forced overspeed burst. Mirrors the
// shape parse.ts expects (see lib/ddd/parse.ts).
//
// A previous version clamped a plain (driftless) random walk at `avgTarget + 12`.
// Over a multi-hour episode the walk drifted to that ceiling and *sat* there,
// which both falsely inflated "hasOverspeed" and drew a flat-topped line — most
// visibly a hard shelf at 50 km/h for slow targets (avgTarget ≈ 38 → cap 50).
// Mean reversion keeps the trace centred on avgTarget instead of pinning against
// a ceiling, so non-forced sessions stay clear of OVERSPEED_KMH with no visible
// clip; overspeed is introduced only by the explicit forced burst.
export function buildSpeedSamples(
  durationSec: number,
  avgTarget: number,
  forceOverspeed: boolean,
): Uint8Array {
  // A safety ceiling only. With mean reversion it is approached rarely enough to
  // leave no flat shelf; non-forced stays just under the limit so it never trips.
  const ceil = forceOverspeed ? 130 : OVERSPEED_KMH - 2;
  const samples = new Uint8Array(durationSec);
  let v = avgTarget;
  for (let i = 0; i < durationSec; i++) {
    v += rand(-3, 3) + (avgTarget - v) * 0.08;
    if (v < 0) v = 0;
    if (v > ceil) v = ceil;
    samples[i] = Math.round(v);
  }
  if (forceOverspeed) {
    const start = rand(0, Math.max(0, durationSec - 45));
    for (let k = 0; k < 30 && start + k < durationSec; k++) {
      samples[start + k] = rand(OVERSPEED_KMH + 1, OVERSPEED_KMH + 15);
    }
  }
  return samples;
}
export function summarizeSamples(samples: Uint8Array): { max: number; avg: number; hasOverspeed: boolean } {
  let max = 0;
  let sum = 0;
  let hasOverspeed = false;
  for (const v of samples) {
    sum += v;
    if (v > max) max = v;
    if (v > OVERSPEED_KMH) hasOverspeed = true;
  }
  return { max, avg: samples.length > 0 ? sum / samples.length : 0, hasOverspeed };
}

async function createManyChunked<T>(
  fn: (data: T[]) => Promise<unknown>,
  rows: T[],
  size = 500,
): Promise<void> {
  for (let i = 0; i < rows.length; i += size) {
    await fn(rows.slice(i, i + size));
  }
}

// Wipes the previously-generated mock subset (matched by the reserved card
// number / VU serial prefixes) so this script is safely re-runnable without
// duplicating rows or touching the real fixture-ingested driver/vehicle.
async function wipeExistingMock(companyId: number): Promise<void> {
  const [mockVehicles, mockDrivers] = await Promise.all([
    prisma.vehicle.findMany({
      where: { companyId, OR: MOCK_VU_PREFIXES.map((p) => ({ vuSerial: { startsWith: p } })) },
      select: { id: true },
    }),
    prisma.driver.findMany({
      where: { companyId, cardNumber: { startsWith: MOCK_CARD_PREFIX } },
      select: { id: true },
    }),
  ]);
  const vehicleIds = mockVehicles.map((v) => v.id);
  const driverIds = mockDrivers.map((d) => d.id);
  if (vehicleIds.length === 0 && driverIds.length === 0) return;

  await prisma.deadlineTracker.deleteMany({
    where: { companyId, OR: [{ vehicleId: { in: vehicleIds } }, { driverId: { in: driverIds } }] },
  });
  await prisma.drivingSession.deleteMany({
    where: { companyId, OR: [{ vehicleId: { in: vehicleIds } }, { driverId: { in: driverIds } }] },
  });
  await prisma.tachoFile.deleteMany({
    where: {
      companyId,
      OR: [
        ...MOCK_VU_PREFIXES.map((p) => ({ vuSerial: { startsWith: p } })),
        { cardNumber: { startsWith: MOCK_CARD_PREFIX } },
      ],
    },
  });
  await prisma.vehicle.deleteMany({ where: { id: { in: vehicleIds } } });
  await prisma.driver.deleteMany({ where: { id: { in: driverIds } } });
  console.log(`Wiped previous mock fleet: ${vehicleIds.length} vehicles, ${driverIds.length} drivers.`);
}

async function main() {
  const now = new Date();
  await wipeExistingMock(COMPANY_ID);

  // --- vehicles ---
  const vehicleIds = Array.from({ length: VEHICLE_COUNT }, () => randomUUID());
  const vehicleMassStorageOffset: number[] = [];
  const vehicleRows = vehicleIds.map((id, i) => {
    vehicleMassStorageOffset[i] = offsetForStatus(pickStatus4(i), 90, 14);
    const calibStatus = pickCalibStatus(i + 2);
    const calibrationDate57b =
      calibStatus === "NULL" ? null : new Date(now.getTime() - offsetForStatus(calibStatus, 730, 30) * DAY_MS);
    return {
      id,
      companyId: COMPANY_ID,
      vuSerial: mockVuSerial(i),
      vin: mockVin(i),
      registration: mockPlate(i),
      manufacturer: pick(MANUFACTURERS),
      calibrationDate57b,
    };
  });
  await prisma.vehicle.createMany({ data: vehicleRows });

  // --- drivers ---
  const driverIds = Array.from({ length: DRIVER_COUNT }, () => randomUUID());
  const driverCardOffset: number[] = [];
  const driverRows = driverIds.map((id, j) => {
    driverCardOffset[j] = offsetForStatus(pickStatus4(j), 28, 7);
    return {
      id,
      companyId: COMPANY_ID,
      cardNumber: mockCardNumber(j),
      // Offset the status seed so a driver's card-expiry status is independent
      // of their download status (an OK download can still have a WARNING expiry).
      cardExpiryDate: expiryForStatus(pickStatus4(j + 3), now.getTime()),
      firstName: pick(FIRST_NAMES),
      lastName: pick(LAST_NAMES),
      isStub: false,
    };
  });
  await prisma.driver.createMany({ data: driverRows });

  // --- bipartite driver <-> vehicle assignment (every vehicle gets 2 regular
  // drivers; every driver ends up assigned to at least 1 vehicle) ---
  const vehicleDriverPool: number[][] = Array.from({ length: VEHICLE_COUNT }, () => []);
  const driverVehiclePool: number[][] = Array.from({ length: DRIVER_COUNT }, () => []);
  for (let v = 0; v < VEHICLE_COUNT; v++) {
    const partners = Array.from(new Set([(v * 2) % DRIVER_COUNT, (v * 2 + 1) % DRIVER_COUNT]));
    vehicleDriverPool[v] = partners;
    for (const d of partners) driverVehiclePool[d].push(v);
  }

  // --- synthetic download history: one stream per vehicle (mass storage,
  // ~90d cadence) and one per driver (card download, ~28d cadence) ---
  const tachoFileRows: Prisma.TachoFileCreateManyInput[] = [];
  const sessionRows: Prisma.DrivingSessionCreateManyInput[] = [];

  function buildStream(opts: {
    idPrefix: string;
    finalOffsetDays: number;
    intervalDays: number;
    eventCount: number;
    vuSerialForFile: string | null;
    cardNumberForFile: string | null;
    ownVehicleId: string | null;
    ownDriverId: string | null;
    partnerPool: string[];
  }) {
    for (let e = 0; e < opts.eventCount; e++) {
      const offsetDays =
        e === 0 ? opts.finalOffsetDays : opts.finalOffsetDays + e * opts.intervalDays + rand(-3, 5);
      const lastActivityAt = new Date(now.getTime() - offsetDays * DAY_MS);
      const windowDays = rand(2, Math.max(2, Math.min(10, opts.intervalDays - 3)));
      const coverageStart = new Date(lastActivityAt.getTime() - windowDays * DAY_MS);
      const fileId = randomUUID();
      const sessionCount = rand(2, 4);
      let totalMinutes = 0;

      for (let s = 0; s < sessionCount; s++) {
        const minutes = rand(45, 420);
        const durationSec = minutes * 60;
        const latestStartMs = Math.max(0, windowDays * DAY_MS - durationSec * 1000);
        const startedAt = new Date(coverageStart.getTime() + rand(0, latestStartMs));
        const endedAt = new Date(startedAt.getTime() + durationSec * 1000 - 1000);
        const avgTarget = rand(35, 75);
        const forceOverspeed = Math.random() < 0.18;
        const samples = buildSpeedSamples(durationSec, avgTarget, forceOverspeed);
        const { max, avg, hasOverspeed } = summarizeSamples(samples);

        sessionRows.push({
          id: randomUUID(),
          companyId: COMPANY_ID,
          tachoFileId: fileId,
          vehicleId: opts.ownVehicleId ?? pick(opts.partnerPool),
          driverId: opts.ownDriverId ?? pick(opts.partnerPool),
          startedAt,
          endedAt,
          durationSec,
          sampleCount: minutes,
          maxSpeedKmh: max,
          avgSpeedKmh: avg,
          hasOverspeed,
          speedData: Buffer.from(samples),
        });
        totalMinutes += minutes;
      }

      tachoFileRows.push({
        id: fileId,
        companyId: COMPANY_ID,
        storagePath: `seed://mock-fleet/${opts.idPrefix}-${e}.ddd`,
        originalName: `${opts.idPrefix}_${e}.ddd`,
        fileSize: rand(10_000, 60_000),
        parseStatus: ParseStatus.OK,
        lastActivityAt,
        coverageStart,
        episodeCount: sessionCount,
        totalSampleMinutes: totalMinutes,
        isProbableDuplicate: false,
        vuSerial: opts.vuSerialForFile,
        cardNumber: opts.cardNumberForFile,
      });
    }
  }

  for (let i = 0; i < VEHICLE_COUNT; i++) {
    buildStream({
      idPrefix: `veh-${i}`,
      finalOffsetDays: vehicleMassStorageOffset[i],
      intervalDays: 90,
      eventCount: rand(2, 4),
      vuSerialForFile: mockVuSerial(i),
      cardNumberForFile: null,
      ownVehicleId: vehicleIds[i],
      ownDriverId: null,
      partnerPool: vehicleDriverPool[i].map((j) => driverIds[j]),
    });
  }
  for (let j = 0; j < DRIVER_COUNT; j++) {
    buildStream({
      idPrefix: `drv-${j}`,
      finalOffsetDays: driverCardOffset[j],
      intervalDays: 28,
      eventCount: rand(3, 5),
      vuSerialForFile: null,
      cardNumberForFile: mockCardNumber(j),
      ownVehicleId: null,
      ownDriverId: driverIds[j],
      partnerPool: driverVehiclePool[j].map((i) => vehicleIds[i]),
    });
  }

  await createManyChunked((d) => prisma.tachoFile.createMany({ data: d }), tachoFileRows);
  await createManyChunked((d) => prisma.drivingSession.createMany({ data: d }), sessionRows);
  console.log(
    `Created ${vehicleRows.length} vehicles, ${driverRows.length} drivers, ` +
      `${tachoFileRows.length} tacho files, ${sessionRows.length} sessions.`,
  );

  const deadlines = await recomputeDeadlines(COMPANY_ID, now);
  console.log(
    `Deadlines recomputed: driverCard=${deadlines.driverCardDeadlines} ` +
      `cardExpiry=${deadlines.driverCardExpiryDeadlines} ` +
      `massStorage=${deadlines.vehicleMassStorageDeadlines} §57b=${deadlines.calibration57bDeadlines}`,
  );

  const [files, sessions, drivers, vehicles] = await Promise.all([
    prisma.tachoFile.count({ where: { companyId: COMPANY_ID } }),
    prisma.drivingSession.count({ where: { companyId: COMPANY_ID } }),
    prisma.driver.count({ where: { companyId: COMPANY_ID } }),
    prisma.vehicle.count({ where: { companyId: COMPANY_ID } }),
  ]);
  console.log(
    `\nTotals (company ${COMPANY_ID}): files=${files} sessions=${sessions} ` +
      `drivers=${drivers} vehicles=${vehicles}`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
