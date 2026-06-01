import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/shell/AppHeader";
import { Skeleton } from "@/components/ui/skeleton";

export default async function Loading() {
  const t = await getTranslations("nav");
  return (
    <>
      <AppHeader title={t("sessions")} breadcrumb={[{ label: t("sessions") }, { label: "…" }]} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-4">
          <Skeleton className="h-4 w-24" />

          {/* Summary card */}
          <div className="rounded-lg border border-border bg-background p-4">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-2.5 w-28" />
              </div>
              <Skeleton className="h-5 w-28 rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex flex-col gap-1.5">
                  <Skeleton className="h-2 w-12" />
                  <Skeleton className="h-3 w-14" />
                </div>
              ))}
            </div>
          </div>

          {/* Chart card */}
          <div className="rounded-lg border border-border bg-background p-4">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="mt-4 h-[340px] w-full" />
          </div>
        </div>
      </main>
    </>
  );
}
