"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// App-level error boundary. Catches render/data failures in any (app) route and
// offers a retry (re-runs the failed segment) without a full reload.
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errors");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center bg-muted/30 p-6">
      <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-border bg-background px-6 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-status-overdue/12 text-status-overdue">
          <TriangleAlert className="size-6" strokeWidth={2} />
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">{t("title")}</span>
          <span className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            {t("description")}
          </span>
        </div>
        <Button onClick={reset}>
          <RotateCw className="size-4" strokeWidth={2} />
          {t("retry")}
        </Button>
      </div>
    </main>
  );
}
