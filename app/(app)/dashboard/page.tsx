import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/shell/AppHeader";

export default async function DashboardPage() {
  const t = await getTranslations("nav");

  return (
    <>
      <AppHeader title={t("dashboard")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-6">
        <p className="text-sm text-muted-foreground">
          Übersicht folgt in einer späteren Phase.
        </p>
      </main>
    </>
  );
}
