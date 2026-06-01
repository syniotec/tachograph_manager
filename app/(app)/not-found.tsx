import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

// Shown by notFound() (e.g. an unknown session id) and unmatched (app) routes.
export default async function NotFound() {
  const t = await getTranslations("errors");

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center bg-muted/30 p-6">
      <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-border bg-background px-6 py-12 text-center">
        <span className="text-4xl font-bold tracking-tight text-brand tabular-nums">
          {t("notFoundCode")}
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">{t("notFoundTitle")}</span>
          <span className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            {t("notFoundDescription")}
          </span>
        </div>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          <ArrowLeft className="size-4" strokeWidth={2} />
          {t("backToDashboard")}
        </Link>
      </div>
    </main>
  );
}
