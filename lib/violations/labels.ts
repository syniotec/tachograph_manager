import type { ViolationSeverity } from "@prisma/client";

// German severity labels using the official EU enforcement categories
// (MI/SI/VSI/MSI from Regulation (EU) 2016/403).
export const SEVERITY_LABEL: Record<ViolationSeverity, string> = {
  MINOR: "Geringfügig",
  SERIOUS: "Schwerwiegend",
  VERY_SERIOUS: "Sehr schwerwiegend",
  MOST_SERIOUS: "Schwerst",
};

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
