import { readFileSync } from "node:fs";
import path from "node:path";
import { recomputeDeadlines } from "../lib/deadlines/recompute";
import { ingestTachoFile } from "../lib/ingest/ingestTachoFile";
import { prisma } from "../lib/db/prisma";

// Loads the two real .ddd downloads into the pilot tenant (company 1) so the app
// is demoable with genuine data. Order matters: 0732 first, then 0817 — the later
// download re-covers part of 0732's window on the same VU, so it should flag as a
// probable duplicate. Idempotent: re-running skips already-ingested downloads
// (same unit + same last-activity instant).
const COMPANY_ID = 1;
const FIXTURES = ["tacho_file_20260528_0732.ddd", "tacho_file_20260528_0817.ddd"];

async function main() {
  for (const name of FIXTURES) {
    const buffer = readFileSync(path.resolve(process.cwd(), name));
    const result = await ingestTachoFile({
      companyId: COMPANY_ID,
      buffer,
      originalName: name,
      storagePath: `seed://${name}`,
    });
    console.log(
      `${name}: status=${result.parseStatus} created=${result.created} ` +
        `duplicate=${result.isProbableDuplicate} episodes=${result.episodeCount} ` +
        `driver=${result.driverId ?? "—"} vehicle=${result.vehicleId ?? "—"}`,
    );
  }

  const deadlines = await recomputeDeadlines(COMPANY_ID);
  console.log(
    `\nDeadlines recomputed: driverCard=${deadlines.driverCardDeadlines} ` +
      `cardExpiry=${deadlines.driverCardExpiryDeadlines} ` +
      `massStorage=${deadlines.vehicleMassStorageDeadlines} ` +
      `§57b=${deadlines.calibration57bDeadlines}`,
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
