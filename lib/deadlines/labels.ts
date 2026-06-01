import type { DeadlineStatus, DeadlineType } from "@prisma/client";
import type { Translate } from "@/lib/i18n/config";

// Localised labels for the deadlines table. §57b is the German road-safety
// inspection (Fahrzeuguntersuchung nach §57b StVZO); the others are the
// tachograph download obligations.
export function deadlineTypeLabel(t: Translate, type: DeadlineType): string {
  return t(`labels.deadlineType.${type}`);
}

export function deadlineStatusLabel(t: Translate, status: DeadlineStatus): string {
  return t(`labels.deadlineStatus.${status}`);
}
