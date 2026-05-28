// Mirrors the Prisma `Role` enum, but as a plain union so client components
// (the nav rail) don't pull the server Prisma client into the browser bundle.
export const ROLES = ["ADMIN", "FLEET_MANAGER", "DISPATCHER"] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
