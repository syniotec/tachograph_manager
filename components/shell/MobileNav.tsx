"use client";

import { Menu, Settings, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Role } from "@/lib/auth/roles";
import { navItemsForRole } from "@/lib/nav";
import { cn } from "@/lib/utils";

// Mobile/tablet navigation: a hamburger that opens a full-height slide-in
// drawer mirroring the desktop rail. Hidden from lg up, where the persistent
// AppRail takes over.
export function MobileNav({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = useTranslations("nav");
  const items = navItemsForRole(role);

  // Close on navigation: reset during render when the route changes, rather
  // than in an effect (avoids react-hooks/set-state-in-effect).
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  // Close on Escape while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const linkClass = (active: boolean) =>
    cn(
      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
      active
        ? "bg-sidebar-primary text-sidebar-primary-foreground"
        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Menü öffnen"
        aria-expanded={open}
        className="grid size-9 shrink-0 place-items-center rounded-lg text-foreground transition-colors hover:bg-muted lg:hidden"
      >
        <Menu className="size-5" strokeWidth={2} />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Menü schließen"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <nav
            aria-label="Hauptnavigation"
            className="absolute inset-y-0 left-0 flex w-64 max-w-[80vw] flex-col gap-1 bg-sidebar p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <Link
                href="/dashboard"
                aria-label="SAM"
                className="grid size-9 place-items-center rounded-lg bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground"
              >
                S
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Menü schließen"
                className="grid size-9 place-items-center rounded-lg text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <X className="size-5" strokeWidth={2} />
              </button>
            </div>

            {items.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={linkClass(active)}
                >
                  <Icon className="size-5 shrink-0" strokeWidth={2} />
                  <span>{t(item.key)}</span>
                </Link>
              );
            })}

            <Link
              href="/settings"
              aria-current={pathname.startsWith("/settings") ? "page" : undefined}
              className={cn("mt-auto", linkClass(pathname.startsWith("/settings")))}
            >
              <Settings className="size-5 shrink-0" strokeWidth={2} />
              <span>Einstellungen</span>
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}
