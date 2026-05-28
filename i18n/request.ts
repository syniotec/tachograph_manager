import { getRequestConfig } from "next-intl/server";

// v1 is German-only. The i18n architecture is in place (next-intl) so adding
// locales later is a matter of negotiating the active locale here.
export const DEFAULT_LOCALE = "de" as const;

export default getRequestConfig(async () => {
  const locale = DEFAULT_LOCALE;
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
