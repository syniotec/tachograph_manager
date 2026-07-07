import { type FeederSession, sessionsToIntervals } from "./feeder";
import {
  checkContinuousDriving,
  checkDailyDriving,
  checkDailyRest,
  checkWeeklyDriving,
} from "./rules";
import type { DetectedViolation } from "./types";

export type { FeederSession } from "./feeder";
export type { DetectedViolation, ViolationCategory } from "./types";

// Run the full EU 561 rule set over ONE driver's episodes. The caller groups
// sessions per driver (weekly/daily limits are per-driver) and resolves
// driverId/vehicleId around each returned violation. Output is chronological.
export function computeViolations(sessions: FeederSession[]): DetectedViolation[] {
  const timeline = sessionsToIntervals(sessions);
  if (timeline.length === 0) return [];

  return [
    ...checkContinuousDriving(timeline),
    ...checkDailyDriving(timeline),
    ...checkDailyRest(timeline),
    ...checkWeeklyDriving(timeline),
  ].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}
