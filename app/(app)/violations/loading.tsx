import { getTranslations } from "next-intl/server";
import { StatTilesSkeleton, TableSkeleton } from "@/components/domain/Skeletons";
import { AppHeader } from "@/components/shell/AppHeader";

export default async function Loading() {
  const t = await getTranslations("nav");
  return (
    <>
      <AppHeader title={t("violations")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <StatTilesSkeleton count={4} />
          <TableSkeleton rows={6} />
        </div>
      </main>
    </>
  );
}
