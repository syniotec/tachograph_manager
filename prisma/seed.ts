import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

// Pilot tenant from the handover. Idempotent so `migrate dev` (which auto-runs
// the seed) and an explicit `db:seed` don't collide.
const COMPANY_ID = 1;
const COMPANY_NAME = "M. Huhs Lohn- & Fuhrunternehmen GmbH";

// Placeholder admin id. Once Supabase auth is wired this row is linked to (or
// replaced by) the real auth.users uid; email stays the stable lookup key.
const ADMIN_ID = "00000000-0000-0000-0000-000000000001";
const ADMIN_EMAIL = "admin@m-huhs.de";

async function main() {
  const company = await prisma.company.upsert({
    where: { id: COMPANY_ID },
    update: { name: COMPANY_NAME },
    create: { id: COMPANY_ID, name: COMPANY_NAME },
  });

  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { role: Role.ADMIN, companyId: company.id },
    create: {
      id: ADMIN_ID,
      email: ADMIN_EMAIL,
      name: "Admin",
      role: Role.ADMIN,
      companyId: company.id,
    },
  });

  console.log(`Seeded company #${company.id} "${company.name}" + admin ${ADMIN_EMAIL}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
