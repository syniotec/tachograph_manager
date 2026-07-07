import { describe, expect, it } from "vitest";
import { computeViolations, type FeederSession } from "./index";
import {
  checkContinuousDriving,
  checkDailyDriving,
  checkDailyRest,
  checkWeeklyDriving,
} from "./rules";
import type { ActivityInterval, ActivityKind } from "./types";

const MIN = 60_000;

// Build a contiguous timeline from a start instant and a list of [kind, minutes]
// segments — mirrors the DRIVE/REST alternation the feeder produces.
function timeline(startISO: string, segs: [ActivityKind, number][]): ActivityInterval[] {
  let t = Date.parse(startISO);
  return segs.map(([kind, min]) => {
    const start = new Date(t);
    t += min * MIN;
    return { start, end: new Date(t), kind, sessionId: null };
  });
}

const H = 60;

describe("checkContinuousDriving (Art. 7 — 4.5h without a ≥45-min break)", () => {
  it("passes driving under 4.5h", () => {
    expect(checkContinuousDriving(timeline("2026-03-02T04:00:00Z", [["DRIVE", 4 * H]]))).toEqual([]);
  });

  it("flags a single 5h run and grades it MINOR", () => {
    const v = checkContinuousDriving(timeline("2026-03-02T04:00:00Z", [["DRIVE", 5 * H]]));
    expect(v).toHaveLength(1);
    expect(v[0].severity).toBe("MINOR"); // 30 min over
    expect(v[0].code).toBe("Art. 7");
    expect(v[0].liableParty).toBe("DRIVER");
    expect(v[0].fineEur).toBe(60); // ceil(30/15)=2 units × 30 €
    // crossing is exactly 4.5h into the run
    expect(v[0].occurredAt.toISOString()).toBe("2026-03-02T08:30:00.000Z");
  });

  it("resets on a ≥45-min break (two sub-limit runs pass)", () => {
    const tl = timeline("2026-03-02T04:00:00Z", [
      ["DRIVE", 4 * H],
      ["REST", 45],
      ["DRIVE", 4 * H],
    ]);
    expect(checkContinuousDriving(tl)).toEqual([]);
  });

  it("does NOT reset on a sub-45-min gap (run continues, 5h total flagged)", () => {
    const tl = timeline("2026-03-02T04:00:00Z", [
      ["DRIVE", 4 * H],
      ["REST", 30],
      ["DRIVE", 1 * H],
    ]);
    const v = checkContinuousDriving(tl);
    expect(v).toHaveLength(1);
    expect(v[0].severity).toBe("MINOR");
  });

  it("escalates severity with the overrun", () => {
    const sev = (h: number) =>
      checkContinuousDriving(timeline("2026-03-02T04:00:00Z", [["DRIVE", h * H]]))[0].severity;
    expect(sev(6)).toBe("SERIOUS"); // 90 min over
    expect(sev(7)).toBe("VERY_SERIOUS"); // 150 min over
    expect(sev(8)).toBe("MOST_SERIOUS"); // 210 min over
  });
});

describe("checkDailyDriving (Art. 6(1) — over the extended 10h max)", () => {
  it("passes a 9h day", () => {
    expect(checkDailyDriving(timeline("2026-03-02T04:00:00Z", [["DRIVE", 9 * H]]))).toEqual([]);
  });

  it("flags an 11h day (short breaks don't split it) as MINOR", () => {
    const tl = timeline("2026-03-02T04:00:00Z", [
      ["DRIVE", 6 * H],
      ["REST", 30],
      ["DRIVE", 5 * H],
    ]);
    const v = checkDailyDriving(tl);
    expect(v).toHaveLength(1);
    expect(v[0].severity).toBe("MINOR"); // 60 min over
    expect(v[0].code).toBe("Art. 6 Abs. 1");
    expect(v[0].liableParty).toBe("COMPANY"); // driving-time overrun → operator
    expect(v[0].fineEur).toBe(180); // ceil(60/30)=2 × 90 € (operator rate)
  });

  it("splits days on a ≥7h rest — two 8h days both pass", () => {
    const tl = timeline("2026-03-02T04:00:00Z", [
      ["DRIVE", 8 * H],
      ["REST", 8 * H],
      ["DRIVE", 8 * H],
    ]);
    expect(checkDailyDriving(tl)).toEqual([]);
  });

  it("grades a 13h day VERY_SERIOUS", () => {
    const v = checkDailyDriving(timeline("2026-03-02T04:00:00Z", [["DRIVE", 13 * H]]));
    expect(v[0].severity).toBe("VERY_SERIOUS"); // 180 min over
  });
});

describe("checkDailyRest (Art. 8(2) — daily rest below the reduced 9h floor)", () => {
  const wrap = (restMin: number): ActivityInterval[] =>
    timeline("2026-03-02T04:00:00Z", [
      ["DRIVE", 2 * H],
      ["REST", restMin],
      ["DRIVE", 2 * H],
    ]);

  it("flags an 8h boundary rest as SERIOUS", () => {
    const v = checkDailyRest(wrap(8 * H));
    expect(v).toHaveLength(1);
    expect(v[0].severity).toBe("SERIOUS"); // 3h short of 11h
    expect(v[0].fineEur).toBe(90); // 3 started hours × 30 €
    expect(v[0].liableParty).toBe("DRIVER");
  });

  it("passes a 10h reduced rest (≥9h)", () => {
    expect(checkDailyRest(wrap(10 * H))).toEqual([]);
  });

  it("ignores a sub-7h gap (a break, not a failed daily rest)", () => {
    expect(checkDailyRest(wrap(6 * H))).toEqual([]);
  });

  it("grades a 7.5h rest VERY_SERIOUS", () => {
    expect(checkDailyRest(wrap(7 * H + 30))[0].severity).toBe("VERY_SERIOUS"); // 3.5h short
  });
});

describe("checkWeeklyDriving (Art. 6(3) — over 56h in an ISO week)", () => {
  it("passes 50h", () => {
    expect(checkWeeklyDriving(timeline("2026-03-02T00:00:00Z", [["DRIVE", 50 * H]]))).toEqual([]);
  });

  it("flags 60h in one week as MINOR, billed to the operator", () => {
    const v = checkWeeklyDriving(timeline("2026-03-02T00:00:00Z", [["DRIVE", 60 * H]]));
    expect(v).toHaveLength(1);
    expect(v[0].severity).toBe("MINOR"); // 4h over
    expect(v[0].liableParty).toBe("COMPANY");
    expect(v[0].code).toBe("Art. 6 Abs. 3");
  });

  it("buckets by ISO week — a heavy week and a light week yield one violation", () => {
    // 60h from Monday (stays within Mon–Sun), a gap, then 40h the next Monday.
    const tl = timeline("2026-03-02T00:00:00Z", [
      ["DRIVE", 60 * H],
      ["REST", 84 * H], // long gap into the following week
      ["DRIVE", 40 * H],
    ]);
    const v = checkWeeklyDriving(tl);
    expect(v).toHaveLength(1);
  });
});

describe("computeViolations (end-to-end via the feeder)", () => {
  const s = (id: string, startISO: string, durationMin: number): FeederSession => ({
    id,
    startedAt: new Date(startISO),
    endedAt: new Date(Date.parse(startISO) + durationMin * MIN),
  });

  it("returns nothing for a clean single short trip", () => {
    expect(computeViolations([s("a", "2026-03-02T06:00:00Z", 3 * H)])).toEqual([]);
  });

  it("detects a continuous-driving breach from a single long episode", () => {
    const v = computeViolations([s("a", "2026-03-02T06:00:00Z", 7 * H)]);
    expect(v.map((x) => x.category)).toEqual(["BREAK"]); // 7h > 4.5h, but ≤10h daily
    expect(v[0].sessionId).toBe("a");
  });

  it("returns violations sorted by occurrence", () => {
    const v = computeViolations([
      s("a", "2026-03-02T06:00:00Z", 7 * H),
      s("b", "2026-03-05T06:00:00Z", 7 * H),
    ]);
    const times = v.map((x) => x.occurredAt.getTime());
    expect([...times]).toEqual([...times].sort((a, b) => a - b));
  });
});
