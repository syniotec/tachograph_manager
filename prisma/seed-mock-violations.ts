import { prisma } from "../lib/db/prisma";
import { seedMockViolations } from "../lib/violations/mock";

// Populates the pilot tenant (company 1) with demo EU 561 violations so the
// Verstöße screen is demoable. Idempotent — safe to re-run.
const COMPANY_ID = 1;

async function main() {
  const n = await seedMockViolations(COMPANY_ID);
  console.log(`Seeded ${n} mock violations for company ${COMPANY_ID}.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
