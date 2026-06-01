"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/lib/i18n/actions";
import { LOCALE_COOKIE, LOCALES, type Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

// Module-level so the React Compiler lint doesn't treat the document.cookie write
// as mutating a value captured by the component render.
function writeLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

// Writes the NEXT_LOCALE cookie, then refreshes so server components re-render in
// the new language. We set the cookie both client-side (document.cookie) and via
// the server action: the client write guarantees the new value is present before
// router.refresh() re-requests the RSC payload — server-action Set-Cookie headers
// are not always applied in time (and are dropped entirely inside sandboxed
// preview iframes), so the client write is what makes the switch reliable.
// "compact" is a single cycle button for the collapsed rail; "segmented" shows
// both locales (expanded rail, Settings).
export function LocaleSwitcher({
  variant = "segmented",
}: {
  variant?: "segmented" | "compact";
}) {
  const router = useRouter();
  const active = useLocale() as Locale;
  const t = useTranslations("locale");
  const [pending, startTransition] = useTransition();

  function choose(locale: Locale) {
    if (locale === active || pending) return;
    // Write client-side first so the cookie is in place before the refresh
    // re-requests server components; the server action persists it authoritatively.
    writeLocaleCookie(locale);
    startTransition(async () => {
      await setLocale(locale);
      router.refresh();
    });
  }

  if (variant === "compact") {
    const next: Locale = active === "de" ? "en" : "de";
    return (
      <button
        type="button"
        onClick={() => choose(next)}
        disabled={pending}
        aria-label={t("switch")}
        title={t("switch")}
        className="grid size-8 place-items-center rounded-md text-2xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
      >
        {active.toUpperCase()}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={t("switch")}
      className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5"
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          disabled={pending}
          aria-pressed={l === active}
          title={t(l)}
          className={cn(
            "cursor-pointer rounded-md px-2.5 py-1 text-2xs font-semibold uppercase transition-colors disabled:opacity-60",
            l === active
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
