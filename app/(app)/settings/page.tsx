import { Info } from "lucide-react";
import { AppHeader } from "@/components/shell/AppHeader";
import { getCompany } from "@/lib/company/queries";
import { getSessionCompanyId, getSessionRole } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administrator",
  FLEET_MANAGER: "Fuhrparkmanager",
  DISPATCHER: "Disponent",
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-2xs tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className="text-sm text-foreground">{value}</span>
    </div>
  );
}

export default async function SettingsPage() {
  const companyId = await getSessionCompanyId();
  const [company, role] = await Promise.all([getCompany(companyId), getSessionRole()]);

  return (
    <>
      <AppHeader title="Einstellungen" />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <section className="rounded-lg border border-border bg-background p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">Unternehmen</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name" value={company?.name ?? "—"} />
              <Field label="Anschrift" value={company?.address ?? "—"} />
            </div>
          </section>

          <section className="rounded-lg border border-border bg-background p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">Konto</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Rolle" value={ROLE_LABEL[role]} />
              <Field label="Sprache" value="Deutsch" />
            </div>
          </section>

          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
            <span>
              Konto- und Benutzerverwaltung wird mit der Anmeldung verfügbar. Bis dahin
              werden diese Angaben schreibgeschützt angezeigt.
            </span>
          </div>
        </div>
      </main>
    </>
  );
}
