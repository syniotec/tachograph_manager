// The locales the UI ships with. German is the default (the pilot tenant is a
// German haulage company); English is the alternate.
export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "de";

// Standard next-intl cookie name — the server reads it in i18n/request.ts and
// the LocaleSwitcher writes it via the setLocale server action.
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

// The shape both useTranslations() (client) and getTranslations() (server)
// satisfy once unscoped. Label helpers take this so they can resolve full
// `labels.*` keys without each call site managing a scoped translator.
export type Translate = (
  key: string,
  values?: Record<string, string | number | Date>,
) => string;
