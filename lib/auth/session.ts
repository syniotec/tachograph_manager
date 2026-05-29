import type { Role } from "./roles";

// Seam for the current user's role. Task 9 (Supabase auth) replaces the body
// with a real session lookup (read the Supabase user, map to the User row's
// Role). Until then the shell renders as ADMIN so every nav item is visible.
export async function getSessionRole(): Promise<Role> {
  // TODO(auth): resolve from Supabase session + User.role.
  return "ADMIN";
}

// Seam for the current user's tenant. Every query scopes by this. Supabase auth
// will resolve it from the signed-in User row; until then it's the pilot tenant
// (company 1, seeded in prisma/seed.ts).
export async function getSessionCompanyId(): Promise<number> {
  // TODO(auth): resolve from Supabase session + User.companyId.
  return 1;
}
