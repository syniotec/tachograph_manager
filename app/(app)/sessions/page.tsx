import { FileUp, Route } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/domain/EmptyState";
import { AppHeader } from "@/components/shell/AppHeader";
import { buttonVariants } from "@/components/ui/button";
import { getSessionCompanyId } from "@/lib/auth/session";
import { listSessions } from "@/lib/sessions/queries";
import { SessionsView } from "./SessionsView";

// Request-time clock read, isolated from the component body so the date-range
// filter "now" is captured once per request and passed down as a stable prop
// (keeping the purity lint happy and server/client render in agreement).
function requestNowMs(): number {
  return Date.now();
}

export default async function SessionsPage() {
  const t = await getTranslations("nav");
  const companyId = await getSessionCompanyId();
  const sessions = await listSessions(companyId);
  const nowMs = requestNowMs();

  return (
    <>
      <AppHeader title={t("sessions")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto w-full max-w-5xl">
          {sessions.length === 0 ? (
            <EmptyState
              icon={Route}
              title="Noch keine Fahrten erfasst"
              description="Laden Sie eine Tachograph-Datei (.ddd) hoch, um Fahrten, Geschwindigkeitsverläufe und Überschreitungen auszuwerten."
              action={
                <Link href="/upload" className={buttonVariants({ size: "sm" })}>
                  <FileUp className="size-4" />
                  Datei hochladen
                </Link>
              }
              className="mx-auto max-w-xl"
            />
          ) : (
            <SessionsView sessions={sessions} nowMs={nowMs} />
          )}
        </div>
      </main>
    </>
  );
}
