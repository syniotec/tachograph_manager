import { ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const [tApp, tAuth] = await Promise.all([
    getTranslations("app"),
    getTranslations("auth"),
  ]);

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      {/* Brand panel — near-black SAM rail colour, red accent. Desktop only;
          on mobile a compact header sits above the form instead. */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-sidebar-primary text-lg font-bold text-sidebar-primary-foreground">
            S
          </span>
          <div className="leading-tight">
            <p className="text-base font-bold text-white">{tApp("wordmark")}</p>
            <p className="text-xs text-sidebar-foreground">{tApp("name")}</p>
          </div>
        </div>

        <div className="max-w-sm">
          <h2 className="text-2xl font-bold leading-snug text-white">
            {tAuth("tagline")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-sidebar-foreground">
            {tAuth("intro")}
          </p>
        </div>

        <p className="flex items-center gap-2 text-xs text-sidebar-foreground">
          <ShieldCheck className="size-4 shrink-0" strokeWidth={2} />
          EU 561 · §57b · DSGVO-konform
        </p>

        {/* Ghosted oversized wordmark, bottom-right flourish. */}
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-10 -right-6 text-[10rem] font-bold tracking-tight text-white/[0.03]"
        >
          {tApp("wordmark")}
        </span>
      </aside>

      {/* Form panel. */}
      <div className="flex flex-col items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-sm">
          {/* Mobile brand header (hidden on desktop where the panel shows). */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-lg bg-sidebar-primary text-lg font-bold text-sidebar-primary-foreground">
              S
            </span>
            <div className="leading-tight">
              <p className="text-base font-bold text-foreground">
                {tApp("wordmark")}
              </p>
              <p className="text-xs text-muted-foreground">{tApp("name")}</p>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-xl font-bold text-foreground">
              {tAuth("heading")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {tAuth("subheading")}
            </p>
          </div>

          <LoginForm />

          <p className="mt-6 text-center text-xs text-muted-foreground">
            {tAuth("testNote")}
          </p>
        </div>
      </div>
    </main>
  );
}
