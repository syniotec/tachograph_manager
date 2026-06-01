import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { getSessionCompanyId, getSessionRole } from "@/lib/auth/session";
import { getCommandVehicles } from "@/lib/command/queries";
import { getNotifications } from "@/lib/notifications/queries";
import { AccountMenu } from "./AccountMenu";
import { Breadcrumb, type Crumb } from "./Breadcrumb";
import { HeaderActions } from "./HeaderActions";

interface AppHeaderProps {
  title: string;
  /** Short explanation of the page, shown via an info affordance by the title. */
  tooltip?: string;
  breadcrumb?: Crumb[];
  /** Display initials for the account avatar, e.g. "M.M." */
  initials?: string;
}

export async function AppHeader({
  title,
  tooltip,
  breadcrumb,
  initials = "M.M.",
}: AppHeaderProps) {
  const [t, role, companyId] = await Promise.all([
    getTranslations(),
    getSessionRole(),
    getSessionCompanyId(),
  ]);
  const [notifications, vehicles] = await Promise.all([
    getNotifications(companyId, t),
    getCommandVehicles(companyId),
  ]);

  return (
    <header className="relative flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} />}
          <div className="flex min-w-0 items-center gap-1.5">
            <h1 className="truncate text-base font-semibold text-foreground">{title}</h1>
            {tooltip && <InfoTooltip text={tooltip} />}
          </div>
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
        <HeaderActions notifications={notifications} vehicles={vehicles} role={role} />
        <AccountMenu initials={initials} role={role} />
      </div>
    </header>
  );
}
