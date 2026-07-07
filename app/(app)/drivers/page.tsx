import { FileUp, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/domain/EmptyState";
import { AppHeader } from "@/components/shell/AppHeader";
import { buttonVariants } from "@/components/ui/button";
import { getSessionCompanyId } from "@/lib/auth/session";
import { listDrivers } from "@/lib/drivers/queries";
import { formatDate } from "@/lib/format";
import type { Translate } from "@/lib/i18n/config";
import { driverLabel } from "@/lib/sessions/labels";
import { CreateDriverDialog } from "./CreateDriverDialog";

const ROW =
  "grid grid-cols-[minmax(8rem,1fr)_11rem_5rem_8rem] items-center gap-3 px-3";

function StubBadge({ t }: { t: Translate }) {
  return (
    <span
      title={t("drivers.stubLabel")}
      className="shrink-0 rounded bg-status-incomplete/12 px-1 text-2xs font-medium text-status-incomplete"
    >
      {t("drivers.stubShort")}
    </span>
  );
}

export default async function DriversPage() {
  const t = await getTranslations();
  const companyId = await getSessionCompanyId();
  const drivers = await listDrivers(companyId);

  return (
    <>
      <AppHeader title={t("nav.drivers")} tooltip={t("drivers.tooltip")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground tabular-nums">
            {t("drivers.count", { count: drivers.length })}
          </p>
          <CreateDriverDialog />
        </div>
        {drivers.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t("drivers.emptyTitle")}
            description={t("drivers.emptyDescription")}
            action={
              <Link href="/upload" className={buttonVariants({ size: "sm" })}>
                <FileUp className="size-4" />
                {t("drivers.uploadFile")}
              </Link>
            }
            className="mx-auto max-w-xl"
          />
        ) : (
          <>
            {/* Mobile / tablet: stacked cards */}
            <ul className="flex flex-col gap-2 lg:hidden">
              {drivers.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/drivers/${d.id}`}
                    className="flex cursor-pointer flex-col gap-1.5 rounded-lg border border-border bg-background p-3 transition-colors hover:border-ring/50 hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium">{driverLabel(d)}</span>
                      {d.isStub && <StubBadge t={t} />}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="tabular-nums">{d.cardNumber ?? t("drivers.noCard")}</span>
                      <span className="tabular-nums">
                        {t("drivers.tripCount", { count: d.sessionCount })}
                      </span>
                      <span className="tabular-nums">
                        {d.lastSessionAt ? formatDate(d.lastSessionAt) : "—"}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            {/* Desktop: dense table */}
            <div className="hidden overflow-x-auto rounded-lg border border-border bg-background lg:block">
              <div
                className={`${ROW} h-9 min-w-[40rem] border-b border-border bg-muted/40 text-2xs font-medium tracking-wide text-muted-foreground uppercase`}
              >
                <span>{t("drivers.colDriver")}</span>
                <span>{t("drivers.colCardNumber")}</span>
                <span className="text-right">{t("drivers.colTrips")}</span>
                <span className="text-right">{t("drivers.colLastActivity")}</span>
              </div>

              <ul className="divide-y divide-border">
                {drivers.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/drivers/${d.id}`}
                      className={`${ROW} h-12 min-w-[40rem] cursor-pointer text-sm transition-colors hover:bg-muted/40`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-medium">{driverLabel(d)}</span>
                        {d.isStub && <StubBadge t={t} />}
                      </span>
                      <span className="truncate tabular-nums text-muted-foreground">
                        {d.cardNumber ?? "—"}
                      </span>
                      <span className="text-right tabular-nums">{d.sessionCount}</span>
                      <span className="text-right tabular-nums text-muted-foreground">
                        {d.lastSessionAt ? formatDate(d.lastSessionAt) : "—"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </main>
    </>
  );
}
