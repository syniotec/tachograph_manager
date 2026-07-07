import type { LiableParty, ViolationSeverity } from "@prisma/client";
import { fineBreak, fineDrivingOverrun, fineRestShortfall } from "./fines";
import {
  type ActivityInterval,
  type DetectedViolation,
  intervalMinutes,
  LIMITS,
  type ViolationCategory,
} from "./types";

// EU 561 article citations — identical to the localised keys in labels.ts so the
// UI keeps rendering the legal notation. The category drives the charts.
const CODE: Record<ViolationCategory, string> = {
  DAILY_DRIVING: "Art. 6 Abs. 1",
  BREAK: "Art. 7",
  DAILY_REST: "Art. 8 Abs. 2",
  WEEKLY_DRIVING: "Art. 6 Abs. 3",
};

// Primary liable party per infringement. Both parties are technically co-liable
// under German enforcement, so this is a single-attribution simplification along
// a defensible line: driving-TIME overruns (daily/weekly) reflect how the operator
// schedules work → operator (Halterverantwortung); break and rest failures are the
// driver's personal duty to pause/rest → driver. (WORKING_TIME/§21a is reserved.)
const PARTY: Record<ViolationCategory, LiableParty> = {
  DAILY_DRIVING: "COMPANY",
  BREAK: "DRIVER",
  DAILY_REST: "DRIVER",
  WEEKLY_DRIVING: "COMPANY",
};

// Severity bands (Reg (EU) 2016/403), expressed as the upper bound in minutes of
// the overage/shortfall magnitude. First band whose bound the magnitude does not
// exceed wins; anything past the last band is MOST_SERIOUS.
function band(magnitude: number, bands: [number, ViolationSeverity][]): ViolationSeverity {
  for (const [max, sev] of bands) if (magnitude <= max) return sev;
  return "MOST_SERIOUS";
}

// "647" → "10:47" (hours:minutes), for the compact, mostly-numeric detail line.
function hm(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

// Monday 00:00 UTC of the interval's week — a stable ISO-week bucket key.
function weekStartUTC(d: Date): number {
  const daysSinceMonday = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysSinceMonday);
}

function make(
  category: ViolationCategory,
  severity: ViolationSeverity,
  occurredAt: Date,
  fineEur: number,
  description: string,
  sessionId: string | null,
): DetectedViolation {
  return {
    occurredAt,
    code: CODE[category],
    category,
    severity,
    liableParty: PARTY[category],
    fineEur,
    description,
    sessionId,
  };
}

// ── Art. 7 — continuous driving without a qualifying break ───────────────────
// A "run" of driving is broken only by a REST ≥ 45 min; shorter gaps don't reset
// the 4.5h counter (they're not a valid break). One violation per run whose total
// driving exceeds 4.5h, anchored at the instant the run crossed 4.5h.
//
// Approximation limit: the regulation's 15+30 split break isn't reconstructed —
// only a single ≥45-min gap resets the run — so a legitimately split break could
// be flagged. Documented in the methodology note.
export function checkContinuousDriving(timeline: ActivityInterval[]): DetectedViolation[] {
  const out: DetectedViolation[] = [];
  let runDrive = 0;
  let crossedAt: Date | null = null;
  let anchor: string | null = null;

  const flush = () => {
    if (runDrive > LIMITS.CONTINUOUS_DRIVE && crossedAt) {
      const overBy = runDrive - LIMITS.CONTINUOUS_DRIVE;
      const severity = band(overBy, [
        [30, "MINOR"],
        [90, "SERIOUS"],
        [150, "VERY_SERIOUS"],
      ]);
      out.push(
        make(
          "BREAK",
          severity,
          crossedAt,
          fineBreak(overBy, PARTY.BREAK),
          `${hm(runDrive)} h / max 4:30 h`,
          anchor,
        ),
      );
    }
    runDrive = 0;
    crossedAt = null;
    anchor = null;
  };

  for (const iv of timeline) {
    if (iv.kind === "DRIVE") {
      const mins = intervalMinutes(iv);
      if (!crossedAt && runDrive + mins > LIMITS.CONTINUOUS_DRIVE) {
        crossedAt = new Date(iv.start.getTime() + (LIMITS.CONTINUOUS_DRIVE - runDrive) * 60_000);
        anchor = iv.sessionId;
      }
      runDrive += mins;
    } else if (intervalMinutes(iv) >= LIMITS.QUALIFYING_BREAK) {
      flush();
    }
  }
  flush();
  return out;
}

// Split the timeline into driving "days" (separated by a REST ≥ 7h, the
// daily-rest boundary) and expose those boundary rests. Medium/short rests (<7h)
// stay inside a day and never appear as boundaries.
function partitionDays(timeline: ActivityInterval[]): {
  days: ActivityInterval[][];
  boundaries: ActivityInterval[];
} {
  const days: ActivityInterval[][] = [];
  const boundaries: ActivityInterval[] = [];
  let current: ActivityInterval[] = [];

  for (const iv of timeline) {
    if (iv.kind === "DRIVE") {
      current.push(iv);
    } else if (intervalMinutes(iv) >= LIMITS.DAY_BOUNDARY_REST) {
      if (current.length) days.push(current);
      boundaries.push(iv);
      current = [];
    }
  }
  if (current.length) days.push(current);
  return { days, boundaries };
}

// ── Art. 6(1) — daily driving over the extended 10h maximum ──────────────────
export function checkDailyDriving(timeline: ActivityInterval[]): DetectedViolation[] {
  const out: DetectedViolation[] = [];
  for (const day of partitionDays(timeline).days) {
    let drive = 0;
    let crossedAt: Date | null = null;
    let anchor: string | null = null;

    for (const iv of day) {
      const mins = intervalMinutes(iv);
      if (!crossedAt && drive + mins > LIMITS.DAILY_DRIVE) {
        crossedAt = new Date(iv.start.getTime() + (LIMITS.DAILY_DRIVE - drive) * 60_000);
        anchor = iv.sessionId;
      }
      drive += mins;
    }

    if (drive > LIMITS.DAILY_DRIVE && crossedAt) {
      const overBy = drive - LIMITS.DAILY_DRIVE;
      const severity = band(overBy, [
        [60, "MINOR"],
        [120, "SERIOUS"],
        [210, "VERY_SERIOUS"],
      ]);
      out.push(
        make(
          "DAILY_DRIVING",
          severity,
          crossedAt,
          fineDrivingOverrun(overBy, PARTY.DAILY_DRIVING),
          `${hm(drive)} h / max 10:00 h`,
          anchor,
        ),
      );
    }
  }
  return out;
}

// ── Art. 8(2) — daily rest shorter than the reduced 9h floor ─────────────────
// Only boundary rests (≥7h, i.e. clearly an overnight-rest attempt) are judged,
// so ordinary breaks aren't mistaken for a failed daily rest.
export function checkDailyRest(timeline: ActivityInterval[]): DetectedViolation[] {
  const out: DetectedViolation[] = [];
  for (const rest of partitionDays(timeline).boundaries) {
    const mins = intervalMinutes(rest);
    if (mins < LIMITS.MIN_DAILY_REST) {
      const shortBy = LIMITS.FULL_DAILY_REST - mins;
      const severity = band(shortBy, [
        [180, "SERIOUS"],
        [240, "VERY_SERIOUS"],
      ]);
      out.push(
        make(
          "DAILY_REST",
          severity,
          rest.start,
          fineRestShortfall(shortBy, PARTY.DAILY_REST),
          `${hm(mins)} h / min 11:00 h`,
          null,
        ),
      );
    }
  }
  return out;
}

// ── Art. 6(3) — weekly driving over 56h ──────────────────────────────────────
export function checkWeeklyDriving(timeline: ActivityInterval[]): DetectedViolation[] {
  const weeks = new Map<number, { drive: number; crossedAt: Date | null }>();

  for (const iv of timeline) {
    if (iv.kind !== "DRIVE") continue;
    const key = weekStartUTC(iv.start);
    const acc = weeks.get(key) ?? { drive: 0, crossedAt: null };
    const mins = intervalMinutes(iv);
    if (!acc.crossedAt && acc.drive + mins > LIMITS.WEEKLY_DRIVE) {
      acc.crossedAt = new Date(iv.start.getTime() + (LIMITS.WEEKLY_DRIVE - acc.drive) * 60_000);
    }
    acc.drive += mins;
    weeks.set(key, acc);
  }

  const out: DetectedViolation[] = [];
  for (const acc of weeks.values()) {
    if (acc.drive > LIMITS.WEEKLY_DRIVE && acc.crossedAt) {
      const overBy = acc.drive - LIMITS.WEEKLY_DRIVE;
      const severity = band(overBy, [
        [240, "MINOR"],
        [840, "SERIOUS"],
        [1440, "VERY_SERIOUS"],
      ]);
      out.push(
        make(
          "WEEKLY_DRIVING",
          severity,
          acc.crossedAt,
          fineDrivingOverrun(overBy, PARTY.WEEKLY_DRIVING),
          `${hm(acc.drive)} h / max 56:00 h`,
          null,
        ),
      );
    }
  }
  return out;
}
