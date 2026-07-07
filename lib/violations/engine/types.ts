import type { LiableParty, ViolationSeverity } from "@prisma/client";

// ── The decoupling seam ──────────────────────────────────────────────────────
// The rule engine reads a normalised activity timeline, NEVER raw speed. Today
// the feeder derives this from speed episodes (DRIVE = one episode, REST = the
// gap between episodes — see feeder.ts). If real driver-activity records are ever
// decoded from the .ddd, only the feeder changes; rules.ts and its tests do not.
//
// APPROXIMATION CAVEATS baked into this model (surfaced to the user as the
// Violations methodology note):
//  - Speed-0 seconds inside an episode can't be split "driving" vs "other work",
//    so a DRIVE interval slightly over-counts pure driving.
//  - A REST gap can be a genuine rest OR a card-pull / a switch to an
//    un-downloaded vehicle / simply the edge of this file's coverage — so the
//    feeder does NOT emit rests before the first or after the last episode.
//  - Attribution is per-VU: a driver's time in un-downloaded vehicles is invisible
//    (the engine under-counts rather than inventing driving).
export type ActivityKind = "DRIVE" | "REST";

export interface ActivityInterval {
  start: Date;
  end: Date;
  kind: ActivityKind;
  /** DRIVE: the source episode (null once overlapping episodes were merged). REST: always null. */
  sessionId: string | null;
}

// Stable category key — localised in labels.ts. Distinct from the legal article
// `code`: the code is the citation, the category is what the charts group by.
export type ViolationCategory = "DAILY_DRIVING" | "BREAK" | "DAILY_REST" | "WEEKLY_DRIVING";

// One infringement the engine detected. Persisted 1:1 to a Violation row; the
// recompute layer resolves driverId/vehicleId around it (vehicleId via sessionId).
export interface DetectedViolation {
  occurredAt: Date;
  code: string; // EU 561 article citation, e.g. "Art. 6 Abs. 1"
  category: ViolationCategory;
  severity: ViolationSeverity;
  liableParty: LiableParty;
  fineEur: number; // whole EUR, from the Bußgeldkatalog
  /** Specific DE detail with the measured magnitude baked in (row `description`). */
  description: string;
  /** DRIVE episode that anchored the violation, when it maps to a single one. */
  sessionId: string | null;
}

export const MIN_PER_HOUR = 60;

// ── Legal thresholds (minutes) ───────────────────────────────────────────────
// The approximation flags only clear breaches, leaving the regulation's
// "allowed N times per week" extensions unflagged to avoid false positives:
//  - daily driving may be extended to 10h twice a week → flag only above 10h
//  - daily rest may be reduced to 9h three times a week → flag only below 9h
export const LIMITS = {
  /** Art. 6(1): flag daily driving above the extended 10h maximum. */
  DAILY_DRIVE: 10 * MIN_PER_HOUR,
  /** Art. 7: continuous driving that must be broken by a ≥45-min break. */
  CONTINUOUS_DRIVE: 4.5 * MIN_PER_HOUR,
  /** Art. 7: a REST at least this long is a qualifying break (resets the run). */
  QUALIFYING_BREAK: 45,
  /** Art. 8(2): the full daily-rest requirement — used for the fine magnitude. */
  FULL_DAILY_REST: 11 * MIN_PER_HOUR,
  /** Art. 8(2): flag a daily rest shorter than the reduced 9h floor. */
  MIN_DAILY_REST: 9 * MIN_PER_HOUR,
  /** A REST this long marks a day boundary and counts as a daily-rest attempt.
   *  Below it a gap is treated as a break/wait, not a failed overnight rest —
   *  a conservative heuristic that keeps daily-rest false positives low. */
  DAY_BOUNDARY_REST: 7 * MIN_PER_HOUR,
  /** Art. 6(3): flag weekly driving above 56h. */
  WEEKLY_DRIVE: 56 * MIN_PER_HOUR,
} as const;

export function minutesBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 60_000;
}

export function intervalMinutes(iv: ActivityInterval): number {
  return minutesBetween(iv.start, iv.end);
}
