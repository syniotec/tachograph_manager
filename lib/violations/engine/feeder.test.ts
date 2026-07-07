import { describe, expect, it } from "vitest";
import { type FeederSession, sessionsToIntervals } from "./feeder";

const T0 = Date.parse("2026-03-02T06:00:00Z"); // a Monday
const MIN = 60_000;

// A session starting `offsetMin` after T0, lasting `durationMin`.
function sess(id: string, offsetMin: number, durationMin: number): FeederSession {
  return {
    id,
    startedAt: new Date(T0 + offsetMin * MIN),
    endedAt: new Date(T0 + (offsetMin + durationMin) * MIN),
  };
}

describe("sessionsToIntervals", () => {
  it("returns nothing for no sessions", () => {
    expect(sessionsToIntervals([])).toEqual([]);
  });

  it("drops zero/negative-length sessions", () => {
    const bad: FeederSession = { id: "x", startedAt: new Date(T0), endedAt: new Date(T0) };
    expect(sessionsToIntervals([bad])).toEqual([]);
  });

  it("emits a lone DRIVE with no edge rests for a single episode", () => {
    const tl = sessionsToIntervals([sess("a", 0, 120)]);
    expect(tl.map((i) => i.kind)).toEqual(["DRIVE"]);
    expect(tl[0].sessionId).toBe("a");
  });

  it("weaves a REST between two episodes but never at the edges", () => {
    const tl = sessionsToIntervals([sess("a", 0, 120), sess("b", 300, 60)]);
    expect(tl.map((i) => i.kind)).toEqual(["DRIVE", "REST", "DRIVE"]);
    const rest = tl[1];
    expect((rest.end.getTime() - rest.start.getTime()) / MIN).toBe(180); // 300 - 120
    expect(rest.sessionId).toBeNull();
  });

  it("sorts unsorted input by start time", () => {
    const tl = sessionsToIntervals([sess("b", 300, 60), sess("a", 0, 120)]);
    expect(tl.map((i) => i.sessionId)).toEqual(["a", null, "b"]);
  });

  it("merges overlapping episodes into one DRIVE and clears provenance", () => {
    const tl = sessionsToIntervals([sess("a", 0, 120), sess("b", 60, 120)]); // overlap 60–120
    expect(tl.map((i) => i.kind)).toEqual(["DRIVE"]);
    expect((tl[0].end.getTime() - tl[0].start.getTime()) / MIN).toBe(180); // 0 → 180
    expect(tl[0].sessionId).toBeNull();
  });

  it("merges touching episodes (end === next start)", () => {
    const tl = sessionsToIntervals([sess("a", 0, 120), sess("b", 120, 60)]);
    expect(tl.map((i) => i.kind)).toEqual(["DRIVE"]);
    expect((tl[0].end.getTime() - tl[0].start.getTime()) / MIN).toBe(180);
  });
});
