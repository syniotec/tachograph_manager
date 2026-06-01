import { getTranslations } from "next-intl/server";
import { CardSkeleton, StatTilesSkeleton } from "@/components/domain/Skeletons";
import { AppHeader } from "@/components/shell/AppHeader";

export default async function Loading() {
  const t = await getTranslations("nav");
  return (
    <>
      <AppHeader title={t("dashboard")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4">
          <StatTilesSkeleton count={4} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </div>
      </main>
    </>
  );
}
