import { prisma } from "@/lib/db/prisma";

export interface CompanyProfile {
  id: number;
  name: string;
  address: string | null;
}

// The signed-in user's tenant profile, shown read-only on the settings page.
export async function getCompany(companyId: number): Promise<CompanyProfile | null> {
  return prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, name: true, address: true },
  });
}
