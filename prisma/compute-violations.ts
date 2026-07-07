import { prisma } from "../lib/db/prisma";
import { recomputeViolations } from "../lib/violations/recompute";

// Derives real EU 561 violations for the pilot tenant (company 1) from its
// current driving sessions and replaces the stored rows. Idempotent — safe to
// re-run after ingesting fixtures / seeding the mock fleet. Run last in the seed
// chain, once sessions exist.
const COMPANY_ID = 1;

async function main() {
  const r = await recomputeViolations(COMPANY_ID);
  console.log(
    `Computed ${r.violations} EU 561 violations across ${r.driversAnalyzed} drivers ` +
      `for company ${COMPANY_ID}.`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
