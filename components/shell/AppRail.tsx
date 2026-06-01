"use client";

import { PanelLeftClose, PanelLeftOpen, Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { Role } from "@/lib/auth/roles";
import { navItemsForRole } from "@/lib/nav";
import { useUIStore } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";
import { LocaleSwitcher } from "./LocaleSwitcher";

// Persistent navigation rail, shown on every viewport. On mobile it is always a
// thin icon rail; from lg up it expands horizontally to labels and the user can
// collapse it back to icons. The expanded/collapsed choice is persisted in the
// UI store; the expand-only reveals are all lg-gated so mobile stays compact.
export function AppRail({ role }: { role: Role }) {
  const pathname = usePathname();
  const t = useTranslations();
  const items = navItemsForRole(role);

  const collapsed = useUIStore((s) => s.railCollapsed);
  const toggleRail = useUIStore((s) => s.toggleRail);

  // The store skips automatic hydration so SSR and the first client render both
  // start expanded; rehydrate from localStorage once mounted to apply the
  // persisted width without a hydration mismatch.
  useEffect(() => {
    useUIStore.persist.rehydrate();
  }, []);
  const expanded = !collapsed;

  const settingsActive = pathname.startsWith("/settings");

  const linkClass = (active: boolean) =>
    cn(
      "flex h-10 items-center justify-center rounded-lg transition-colors",
      expanded && "lg:justify-start lg:gap-3 lg:px-3",
      active
        ? "bg-sidebar-primary text-sidebar-primary-foreground"
        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    );

  const labelClass = cn("truncate text-sm", expanded ? "hidden lg:inline" : "hidden");

  return (
    <nav
      aria-label={t("nav.primary")}
      className={cn(
        "flex h-full shrink-0 flex-col gap-1 bg-sidebar px-2 py-3",
        expanded ? "w-16 lg:w-60" : "w-16",
      )}
    >
      {/* Brand row — when expanded the collapse toggle sits at the logo's
          height on the right (circular). The collapsed icon rail is too narrow
          to seat it beside the logo, so there it drops just below. Both stay
          within the existing w-16 / lg:w-60 widths; the toggle is desktop-only
          since mobile is always the icon rail. */}
      <div className={cn("flex items-center", expanded && "lg:px-1")}>
        <Link
          href="/dashboard"
          aria-label={t("app.wordmark")}
          className="grid size-10 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground"
        >
          S
        </Link>
        <div
          className={cn(
            "ml-2 min-w-0 leading-tight",
            expanded ? "hidden lg:block" : "hidden",
          )}
        >
          <p className="truncate text-sm font-bold text-white">{t("app.wordmark")}</p>
          <p className="truncate text-2xs text-sidebar-foreground">{t("app.name")}</p>
        </div>
        <button
          type="button"
          onClick={toggleRail}
          aria-label={t("nav.collapse")}
          title={t("nav.collapse")}
          className={cn(
            "ml-auto hidden size-9 shrink-0 items-center justify-center rounded-full text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            expanded && "lg:flex",
          )}
        >
          <PanelLeftClose className="size-5" strokeWidth={2} />
        </button>
      </div>

      {/* Expand toggle — collapsed rail only, below the logo (no room beside it). */}
      <button
        type="button"
        onClick={toggleRail}
        aria-label={t("nav.expand")}
        title={t("nav.expand")}
        className={cn(
          "mx-auto hidden size-9 shrink-0 items-center justify-center rounded-full text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          !expanded && "lg:flex",
        )}
      >
        <PanelLeftOpen className="size-5" strokeWidth={2} />
      </button>

      {/* Primary links */}
      <div className="mt-1 flex flex-col gap-1">
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              title={t(`nav.${item.key}`)}
              aria-label={t(`nav.${item.key}`)}
              aria-current={active ? "page" : undefined}
              className={linkClass(active)}
            >
              <Icon className="size-5 shrink-0" strokeWidth={2} />
              <span className={labelClass}>{t(`nav.${item.key}`)}</span>
            </Link>
          );
        })}
      </div>

      {/* Bottom group: language + settings */}
      <div className="mt-auto flex flex-col items-stretch gap-1">
        <div className={cn("flex justify-center", expanded && "lg:hidden")}>
          <LocaleSwitcher variant="compact" />
        </div>
        <div className={cn("hidden px-1", expanded && "lg:flex")}>
          <LocaleSwitcher variant="segmented" />
        </div>

        <Link
          href="/settings"
          title={t("nav.settings")}
          aria-label={t("nav.settings")}
          aria-current={settingsActive ? "page" : undefined}
          className={linkClass(settingsActive)}
        >
          <Settings className="size-5 shrink-0" strokeWidth={2} />
          <span className={labelClass}>{t("nav.settings")}</span>
        </Link>
      </div>
    </nav>
  );
}
