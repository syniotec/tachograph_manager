import type { LiableParty, ViolationSeverity } from "@prisma/client";
import type { Translate } from "@/lib/i18n/config";

// Localised severity labels using the official EU enforcement categories
// (MI/SI/VSI/MSI from Regulation (EU) 2016/403).
export function severityLabel(t: Translate, severity: ViolationSeverity): string {
  return t(`labels.severity.${severity}`);
}

// Maps a stored EU 561 article reference to its catalog key, so both the article
// notation and the description localize. Unknown codes (e.g. future rule-engine
// output) fall back to the values stored on the row.
const CODE_KEY: Record<string, string> = {
  "Art. 6 Abs. 1": "art6-1",
  "Art. 7": "art7",
  "Art. 8 Abs. 2": "art8-2",
  "Art. 6 Abs. 3": "art6-3",
};

export function violationArticle(t: Translate, code: string): string {
  const key = CODE_KEY[code];
  return key ? t(`violations.article.${key}`) : code;
}

export function violationDescription(t: Translate, code: string, fallback: string): string {
  const key = CODE_KEY[code];
  return key ? t(`violations.code.${key}`) : fallback;
}

// Human category (DAILY_DRIVING / BREAK / …) the engine tags each violation with
// — distinct from the legal `code`, and what the by-type chart groups by. Legacy
// rows without a category fall back to the localised article label.
export function violationCategory(t: Translate, category: string | null, code: string): string {
  return category ? t(`violations.category.${category}`) : violationArticle(t, code);
}

// Who bears the fine: driver personally / operator (Halter) / working-time bucket.
export function liablePartyLabel(t: Translate, party: LiableParty): string {
  return t(`violations.party.${party}`);
}

// Short code shown alongside the label.
export const SEVERITY_CODE: Record<ViolationSeverity, string> = {
  MINOR: "MI",
  SERIOUS: "SI",
  VERY_SERIOUS: "VSI",
  MOST_SERIOUS: "MSI",
};

// Severity → chip variant. Amber (incomplete) is deliberately NOT used here — it
// is reserved for missing-data states — so escalation runs neutral → honey → red.
type ChipVariant = "neutral" | "pending" | "overdue";

const SEVERITY_VARIANT: Record<ViolationSeverity, ChipVariant> = {
  MINOR: "neutral",
  SERIOUS: "pending",
  VERY_SERIOUS: "overdue",
  MOST_SERIOUS: "overdue",
};

export function severityToVariant(severity: ViolationSeverity): ChipVariant {
  return SEVERITY_VARIANT[severity];
}
