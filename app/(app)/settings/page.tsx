import { Info } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/shell/AppHeader";
import { LocaleSwitcher } from "@/components/shell/LocaleSwitcher";
import { getSessionCompanyId, getSessionRole } from "@/lib/auth/session";
import { getCompany } from "@/lib/company/queries";
import { DataResetCard } from "./DataResetCard";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-2xs tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className="text-sm text-foreground">{value}</span>
    </div>
  );
}

export default async function SettingsPage() {
  const t = await getTranslations();
  const companyId = await getSessionCompanyId();
  const [company, role] = await Promise.all([getCompany(companyId), getSessionRole()]);

  return (
    <>
      <AppHeader title={t("settings.title")} tooltip={t("settings.tooltip")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <section className="rounded-lg border border-border bg-background p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">{t("settings.company")}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t("settings.companyName")} value={company?.name ?? "—"} />
              <Field label={t("settings.companyAddress")} value={company?.address ?? "—"} />
            </div>
          </section>

          <section className="rounded-lg border border-border bg-background p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">{t("settings.account")}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t("settings.role")} value={t(`account.role.${role}`)} />
              <div className="flex flex-col gap-1">
                <span className="text-2xs tracking-wide text-muted-foreground uppercase">
                  {t("settings.language")}
                </span>
                <LocaleSwitcher variant="segmented" />
                <span className="text-2xs text-muted-foreground">{t("settings.languageHint")}</span>
              </div>
            </div>
          </section>

          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
            <span>{t("settings.readOnlyNote")}</span>
          </div>

          <DataResetCard />
        </div>
      </main>
    </>
  );
}
