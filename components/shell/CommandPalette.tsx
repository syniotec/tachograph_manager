"use client";

import { Search, Truck, Upload, Wrench, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Role } from "@/lib/auth/roles";
import type { CommandVehicle } from "@/lib/command/queries";
import { navItemsForRole } from "@/lib/nav";
import { cn } from "@/lib/utils";

type GroupKey = "navigation" | "actions" | "vehicles";

const GROUP_LABEL_KEY: Record<GroupKey, string> = {
  navigation: "command.groupNavigation",
  actions: "command.groupActions",
  vehicles: "command.groupVehicles",
};

const GROUP_ORDER: GroupKey[] = ["navigation", "actions", "vehicles"];

interface PaletteItem {
  id: string;
  group: GroupKey;
  icon: LucideIcon;
  label: string;
  hint?: string;
  href: string;
}

// Rendered only while open (the parent mounts it on demand), so component state
// initialises fresh on each open — no reset effect needed.
export function CommandPalette({
  onClose,
  vehicles,
  role,
}: {
  onClose: () => void;
  vehicles: CommandVehicle[];
  role: Role;
}) {
  const router = useRouter();
  const t = useTranslations();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  // Flat item list, built fresh from real navigation/actions/fleet data.
  const items = useMemo<PaletteItem[]>(() => {
    const nav: PaletteItem[] = navItemsForRole(role).map((item) => ({
      id: `nav-${item.key}`,
      group: "navigation",
      icon: item.icon,
      label: t(`nav.${item.key}`),
      href: item.href,
    }));

    const actions: PaletteItem[] = [
      {
        id: "action-upload",
        group: "actions",
        icon: Upload,
        label: t("command.uploadFile"),
        href: "/upload",
      },
      {
        id: "action-57b",
        group: "actions",
        icon: Wrench,
        label: t("command.record57b"),
        href: "/deadlines",
      },
    ];

    const fleet: PaletteItem[] = vehicles.map((v) => ({
      id: `vehicle-${v.id}`,
      group: "vehicles",
      icon: Truck,
      label: v.label,
      hint: v.driver ?? undefined,
      href: "/vehicles",
    }));

    return [...nav, ...actions, ...fleet];
  }, [role, t, vehicles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) =>
      `${i.label} ${i.hint ?? ""} ${i.group}`.toLowerCase().includes(q),
    );
  }, [items, query]);

  // Pull focus to the input once the overlay paints (no setState → effect-safe).
  useEffect(() => {
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  // Defensive clamp: filtered only shrinks on a query change, which resets the
  // index to 0, but this keeps the highlight in range regardless.
  const clampedIndex = filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  function select(item: PaletteItem | undefined) {
    if (!item) return;
    onClose();
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      select(filtered[clampedIndex]);
    }
  }

  // Display groups in a fixed order, but keep a flat running index so keyboard
  // selection lines up with the rendered rows.
  const groups = GROUP_ORDER.filter((g) => filtered.some((i) => i.group === g));
  let runningIndex = -1;

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop is a supplementary close affordance; ESC handles keyboard.
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-[12vh]"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("command.ariaDialog")}
        className="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-border px-3.5">
          <Search className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={t("command.placeholder")}
            aria-label={t("command.ariaSearch")}
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-auto py-1.5">
          {filtered.length === 0 ? (
            <p className="px-3.5 py-6 text-center text-sm text-muted-foreground">
              {t("command.noResults", { query })}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group}>
                <p className="px-3.5 pt-2 pb-1 text-2xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t(GROUP_LABEL_KEY[group])}
                </p>
                <ul className="px-1.5 text-sm">
                  {filtered
                    .filter((i) => i.group === group)
                    .map((item) => {
                      runningIndex += 1;
                      const index = runningIndex;
                      const active = index === clampedIndex;
                      const Icon = item.icon;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => select(item)}
                            onMouseMove={() => setActiveIndex(index)}
                            className={cn(
                              "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                              active ? "bg-muted" : "hover:bg-muted/60",
                            )}
                          >
                            <Icon
                              className={cn(
                                "size-4 shrink-0",
                                active ? "text-brand" : "text-muted-foreground",
                              )}
                              strokeWidth={2}
                            />
                            <span className="truncate">{item.label}</span>
                            {item.hint && (
                              <span className="ml-auto truncate text-2xs text-muted-foreground">
                                {item.hint}
                              </span>
                            )}
                            {active && (
                              <kbd
                                className={cn(
                                  "rounded border border-border bg-background px-1.5 py-0.5 text-2xs font-medium text-muted-foreground",
                                  item.hint ? "ml-2.5" : "ml-auto",
                                )}
                              >
                                ↵
                              </kbd>
                            )}
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-border bg-muted/40 px-3.5 py-2 text-2xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-border bg-background px-1 py-0.5">↑</kbd>
            <kbd className="rounded border border-border bg-background px-1 py-0.5">↓</kbd>
            {t("command.navigate")}
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-border bg-background px-1 py-0.5">↵</kbd>
            {t("command.open")}
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-border bg-background px-1 py-0.5">ESC</kbd>
            {t("command.close")}
          </span>
        </div>
      </div>
    </div>
  );
}
