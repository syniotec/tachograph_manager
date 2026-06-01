import { CalendarClock, FileUp } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/domain/EmptyState";
import { AppHeader } from "@/components/shell/AppHeader";
import { buttonVariants } from "@/components/ui/button";
import { getSessionCompanyId } from "@/lib/auth/session";
import { listDeadlines } from "@/lib/deadlines/queries";
import { DeadlinesView } from "./DeadlinesView";

// Request-time clock read, isolated from the component body so the countdown
// "now" is captured once per request and passed down as a stable prop (keeping
// the purity lint happy and server/client render in agreement).
function requestNowMs(): number {
  return Date.now();
}

export default async function DeadlinesPage() {
  const t = await getTranslations("nav");
  const companyId = await getSessionCompanyId();
  const deadlines = await listDeadlines(companyId);
  const nowMs = requestNowMs();

  return (
    <>
      <AppHeader title={t("deadlines")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto w-full max-w-5xl">
          {deadlines.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Noch keine Fristen"
              description="Sobald Tachograph-Dateien importiert sind, starten die Fristen-Uhren für Karten-, Geräte- und §57b-Prüfungen automatisch."
              action={
                <Link href="/upload" className={buttonVariants({ size: "sm" })}>
                  <FileUp className="size-4" />
                  Datei hochladen
                </Link>
              }
              className="mx-auto max-w-xl"
            />
          ) : (
            <DeadlinesView deadlines={deadlines} nowMs={nowMs} />
          )}
        </div>
      </main>
    </>
  );
}
