import type { DeadlineStatus, DeadlineType } from "@prisma/client";

// Pure, deterministic deadline math. No DB, no clock reads — `now` is always an
// argument so this is trivially testable and the recompute engine controls time.
//
// The clock basis (lastCompletedAt) is ALWAYS derived from inside the .ddd
// (MAX block timestamp) or the manual §57b date — NEVER an upload date. Null
// basis means we have no ground truth yet, so the deadline is INCOMPLETE (amber),
// not OK.

export const MS_PER_DAY = 86_400_000;

// Legal re-download / re-calibration intervals.
// DRIVER_CARD_DOWNLOAD is 28d for Gen1 cards (56 for Gen2); intervalDays on the
// row keeps it configurable, but these are the defaults the engine seeds with.
// DRIVER_CARD_EXPIRY has no interval: the basis IS the due date (the card's own
// expiry), so interval 0 makes nextDueAt == the expiry date.
export const INTERVAL_DAYS: Record<DeadlineType, number> = {
  DRIVER_CARD_DOWNLOAD: 28,
  DRIVER_CARD_EXPIRY: 0,
  VEHICLE_MASS_STORAGE: 90,
  CALIBRATION_57B: 730, // 2 years
};

// How many days before the due date we flip OK → WARNING. Wider windows for the
// slower-moving clocks so a fleet manager gets a useful lead time. Card renewal
// takes weeks, so the expiry warning opens a generous 60 days out.
export const WARNING_DAYS: Record<DeadlineType, number> = {
  DRIVER_CARD_DOWNLOAD: 7,
  DRIVER_CARD_EXPIRY: 60,
  VEHICLE_MASS_STORAGE: 14,
  CALIBRATION_57B: 30,
};

export interface ComputedDeadline {
  status: DeadlineStatus;
  nextDueAt: Date | null;
  intervalDays: number;
}

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * MS_PER_DAY);
}

// Whole-day countdown to `target` from `now`. Floors so a due date later today
// still reads as 0 days remaining (not a fractional ~0.4) and the WARNING/OVERDUE
// boundaries land on calendar days rather than partial ones.
export function daysUntil(target: Date, now: Date): number {
  return Math.floor((target.getTime() - now.getTime()) / MS_PER_DAY);
}

// The core state machine. INCOMPLETE when we have no basis; otherwise the due
// date is basis + interval and the status follows the remaining-days countdown.
export function computeStatus(
  type: DeadlineType,
  lastCompletedAt: Date | null,
  now: Date,
): ComputedDeadline {
  const intervalDays = INTERVAL_DAYS[type];

  if (!lastCompletedAt) {
    return { status: "INCOMPLETE", nextDueAt: null, intervalDays };
  }

  const nextDueAt = addDays(lastCompletedAt, intervalDays);
  const remaining = daysUntil(nextDueAt, now);

  let status: DeadlineStatus;
  if (remaining < 0) {
    status = "OVERDUE";
  } else if (remaining <= WARNING_DAYS[type]) {
    status = "WARNING";
  } else {
    status = "OK";
  }

  return { status, nextDueAt, intervalDays };
}
