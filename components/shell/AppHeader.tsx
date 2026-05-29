import { Bell, LayoutGrid, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { getSessionRole } from "@/lib/auth/session";
import { Breadcrumb, type Crumb } from "./Breadcrumb";
import { MobileNav } from "./MobileNav";

interface AppHeaderProps {
  title: string;
  breadcrumb?: Crumb[];
  /** Display initials for the account avatar, e.g. "M.M." */
  initials?: string;
}

export async function AppHeader({ title, breadcrumb, initials = "M.M." }: AppHeaderProps) {
  const [t, role] = await Promise.all([getTranslations(), getSessionRole()]);

  return (
    <header className="relative flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <MobileNav role={role} />
        <div className="flex min-w-0 flex-col gap-0.5">
          {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} />}
          <h1 className="truncate text-base font-semibold text-foreground">{title}</h1>
        </div>
      </div>

      {/* Faint SAM wordmark, ghosted center. Hidden on small screens where it
          would collide with the title and the action buttons. */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 text-lg font-bold tracking-tight text-foreground/5 sm:block"
      >
        {t("app.wordmark")}
      </span>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Button className="rounded-full" size="sm">
          <Plus className="size-4" strokeWidth={2.5} />
          <span className="hidden sm:inline">{t("common.create")}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Benachrichtigungen"
          className="hidden sm:inline-flex"
        >
          <Bell className="size-4.5" strokeWidth={2} />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Menü">
          <LayoutGrid className="size-4.5" strokeWidth={2} />
        </Button>
        <button
          type="button"
          aria-label="Konto"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-2xs font-semibold text-white"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
