import { getTranslations } from "next-intl/server";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const t = await getTranslations("app");

  return (
    <main className="grid min-h-full place-items-center bg-muted/30 p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-background p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span className="grid size-11 place-items-center rounded-lg bg-sidebar-primary text-lg font-bold text-sidebar-primary-foreground">
            S
          </span>
          <div>
            <p className="text-base font-semibold text-foreground">
              {t("wordmark")}
            </p>
            <p className="text-xs text-muted-foreground">{t("name")}</p>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
