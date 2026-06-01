import { getTranslations } from "next-intl/server";
import { TableSkeleton } from "@/components/domain/Skeletons";
import { AppHeader } from "@/components/shell/AppHeader";

export default async function Loading() {
  const t = await getTranslations("nav");
  return (
    <>
      <AppHeader title={t("deadlines")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <TableSkeleton rows={6} />
      </main>
    </>
  );
}
