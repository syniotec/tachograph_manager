import {
  CalendarClock,
  Gauge,
  LayoutDashboard,
  TriangleAlert,
  Truck,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "./auth/roles";

export interface NavItem {
  key: string; // i18n key under "nav"
  href: string;
  icon: LucideIcon;
  roles: readonly Role[];
}

// Role gating (from handover): Dispatcher sees the driving-time views
// (dashboard, speed & activity, violations); Fleet Manager additionally owns
// the compliance tables and ingest; Admin sees everything.
const ALL: readonly Role[] = ["ADMIN", "FLEET_MANAGER", "DISPATCHER"];
const MANAGERS: readonly Role[] = ["ADMIN", "FLEET_MANAGER"];

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ALL },
  { key: "deadlines", href: "/deadlines", icon: CalendarClock, roles: MANAGERS },
  { key: "upload", href: "/upload", icon: Upload, roles: MANAGERS },
  { key: "sessions", href: "/sessions", icon: Gauge, roles: ALL },
  { key: "violations", href: "/violations", icon: TriangleAlert, roles: ALL },
  { key: "drivers", href: "/drivers", icon: Users, roles: MANAGERS },
  { key: "vehicles", href: "/vehicles", icon: Truck, roles: MANAGERS },
];

export function navItemsForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
