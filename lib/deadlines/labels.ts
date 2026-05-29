import type { DeadlineStatus, DeadlineType } from "@prisma/client";

// German labels for the deadlines table. §57b is the German road-safety
// inspection (Fahrzeuguntersuchung nach §57b StVZO); the others are the
// tachograph download obligations.
export const DEADLINE_TYPE_LABEL: Record<DeadlineType, string> = {
  DRIVER_CARD_DOWNLOAD: "Fahrerkarte-Download",
  VEHICLE_MASS_STORAGE: "Massenspeicher-Download",
  CALIBRATION_57B: "§57b-Prüfung",
};

export const DEADLINE_STATUS_LABEL: Record<DeadlineStatus, string> = {
  OK: "OK",
  WARNING: "Bald fällig",
  OVERDUE: "Überfällig",
  INCOMPLETE: "Unvollständig",
};
