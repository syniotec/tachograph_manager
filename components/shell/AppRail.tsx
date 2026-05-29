"use client";

import { Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/auth/roles";
import { navItemsForRole } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function AppRail({ role }: { role: Role }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const items = navItemsForRole(role);

  return (
    <nav
      aria-label="Hauptnavigation"
      className="hidden h-full w-16 shrink-0 flex-col items-center gap-1 bg-sidebar py-3 lg:flex"
    >
      <Link
        href="/dashboard"
        aria-label="SAM"
        className="mb-2 grid size-9 place-items-center rounded-lg bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground"
      >
        S
      </Link>

      {items.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.key}
            href={item.href}
            title={t(item.key)}
            aria-label={t(item.key)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "grid size-10 place-items-center rounded-lg transition-colors",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-5" strokeWidth={2} />
          </Link>
        );
      })}

      <div className="mt-auto flex flex-col items-center gap-1">
        <span className="grid size-9 place-items-center rounded-lg text-2xs font-semibold tracking-wide text-sidebar-foreground">
          DE
        </span>
        <Link
          href="/settings"
          title="Einstellungen"
          aria-label="Einstellungen"
          className="grid size-10 place-items-center rounded-lg text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <Settings className="size-5" strokeWidth={2} />
        </Link>
      </div>
    </nav>
  );
}
