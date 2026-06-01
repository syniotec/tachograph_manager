import { OVERSPEED_KMH } from "@/lib/ddd/types";

export interface OverspeedRun {
  /** Elapsed seconds from the trip start, inclusive. */
  startSec: number;
  /** Elapsed seconds from the trip start, exclusive (first second back under the limit). */
  endSec: number;
  /** Highest km/h reached during the run. */
  peakKmh: number;
}

// Contiguous spans where the speed exceeds the limit, each with its peak. Shared
// by the chart (draws a band per run) and the detail page (lists each run), so
// the visual overlay and the textual breakdown can never disagree.
export function computeOverspeedRuns(speed: number[]): OverspeedRun[] {
  const runs: OverspeedRun[] = [];
  let start = -1;
  let peak = 0;
  for (let i = 0; i < speed.length; i++) {
    if (speed[i] > OVERSPEED_KMH) {
      if (start < 0) {
        start = i;
        peak = speed[i];
      } else if (speed[i] > peak) {
        peak = speed[i];
      }
    } else if (start >= 0) {
      runs.push({ startSec: start, endSec: i, peakKmh: peak });
      start = -1;
    }
  }
  if (start >= 0) runs.push({ startSec: start, endSec: speed.length, peakKmh: peak });
  return runs;
}
