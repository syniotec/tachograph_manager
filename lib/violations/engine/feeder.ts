import type { ActivityInterval } from "./types";

// The single episode a driver drove: just the time span + id. Kept minimal so the
// feeder stays a pure time transform (vehicle/speed live on the DB row, resolved
// by the recompute layer via sessionId).
export interface FeederSession {
  id: string;
  startedAt: Date;
  endedAt: Date;
}

// Turn one driver's speed episodes into a normalised activity timeline:
//   DRIVE per (merged) episode, REST for each gap between consecutive episodes.
//
// The result always starts and ends with a DRIVE interval — the pre-first and
// post-last stretches are NOT emitted as rests, because a gap at the edge of this
// file's coverage tells us nothing about whether the driver actually rested.
//
// Overlapping episodes are merged into one DRIVE interval. Overlaps happen for
// two real reasons: a re-imported (probable-duplicate) download re-covers the
// same minutes, and a driver logged in two vehicles whose downloads overlap.
// Merging both dedups the re-import and prevents a negative-length REST.
export function sessionsToIntervals(sessions: FeederSession[]): ActivityInterval[] {
  const valid = sessions.filter((s) => s.endedAt.getTime() > s.startedAt.getTime());
  if (valid.length === 0) return [];

  const sorted = [...valid].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());

  // Merge overlapping / touching episodes into maximal DRIVE spans.
  const drives: ActivityInterval[] = [];
  for (const s of sorted) {
    const last = drives[drives.length - 1];
    if (last && s.startedAt.getTime() <= last.end.getTime()) {
      // Overlap → extend the current span; it now covers >1 episode, so its
      // provenance is ambiguous and sessionId is cleared.
      if (s.endedAt.getTime() > last.end.getTime()) last.end = s.endedAt;
      last.sessionId = null;
    } else {
      drives.push({ start: s.startedAt, end: s.endedAt, kind: "DRIVE", sessionId: s.id });
    }
  }

  // Weave a REST between each pair of consecutive DRIVE spans.
  const timeline: ActivityInterval[] = [];
  for (let i = 0; i < drives.length; i++) {
    timeline.push(drives[i]);
    const next = drives[i + 1];
    if (next) {
      timeline.push({ start: drives[i].end, end: next.start, kind: "REST", sessionId: null });
    }
  }
  return timeline;
}
