import type { Translate } from "@/lib/i18n/config";

// Display formatters. Tachograph block timestamps are recorded in UTC, so we
// format in UTC verbatim (no local-zone shift) — this keeps the displayed times
// identical to the .ddd ground truth the operator downloaded. Numeric DD.MM.YYYY
// is kept for both locales (unambiguous in the EU context).
const dateFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const timeFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  hour: "2-digit",
  minute: "2-digit",
});

const dateTimeFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const timeSecFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

// Whole-euro amounts (Bußgeldkatalog fines). "90 €" in both locales — the symbol
// is unambiguous EU-wide, so no per-locale variant.
const eurFmt = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
export const formatEur = (amount: number): string => eurFmt.format(amount);

export const formatDate = (d: Date): string => dateFmt.format(d);
export const formatTime = (d: Date): string => timeFmt.format(d);
export const formatTimeSec = (d: Date): string => timeSecFmt.format(d);
export const formatDateTime = (d: Date): string => dateTimeFmt.format(d);

// Seconds → "1 Std. 23 Min." / "23 Min." (de) or "1 h 23 min" / "23 min" (en).
export function formatDuration(t: Translate, totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.round((totalSec % 3600) / 60);
  if (hours > 0) return t("duration.hourMin", { hours, minutes });
  return t("duration.min", { minutes });
}
