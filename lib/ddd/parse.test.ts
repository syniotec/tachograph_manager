import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isProbableDuplicate, parseDdd } from "./parse";
import { CARD_NUMBER_RE, VU_SERIAL_RE, type ParsedTachoFile } from "./types";

// Assertions encode the *empirically verified* structure of the two real .ddd
// fixtures, which supersedes BUILD_PLAN.md's "1,440 contiguous block" claim.
// Both files are a ring buffer of ~44 episodes; 0817 is a later re-download of
// the same vehicle unit and overlaps 0732 (probable duplicate).
const FIXTURES = join(process.cwd());
const fixture = (name: string) =>
  readFileSync(join(FIXTURES, `tacho_file_20260528_${name}.ddd`));

const VU_A = "DU00000920439300";
const VU_B = "DW00000778885003";

let p0732: ParsedTachoFile;
let p0817: ParsedTachoFile;

describe("parseDdd", () => {
  p0732 = parseDdd(fixture("0732"));
  p0817 = parseDdd(fixture("0817"));

  it("parses both fixtures with status OK", () => {
    expect(p0732.parseStatus).toBe("OK");
    expect(p0732.parseError).toBeNull();
    expect(p0817.parseStatus).toBe("OK");
  });

  it("detects the ring buffer of episodes (not one contiguous run)", () => {
    expect(p0732.episodes.length).toBeGreaterThanOrEqual(40);
    expect(p0817.episodes.length).toBeGreaterThanOrEqual(40);
    expect(p0732.episodeCount).toBe(p0732.episodes.length);

    expect(p0732.totalSampleMinutes).toBeGreaterThanOrEqual(1240);
    expect(p0732.totalSampleMinutes).toBeLessThanOrEqual(1280);
    expect(p0817.totalSampleMinutes).toBeGreaterThanOrEqual(1235);
    expect(p0817.totalSampleMinutes).toBeLessThanOrEqual(1275);
  });

  it("places the first episode at the start of the data region", () => {
    for (const p of [p0732, p0817]) {
      expect(p.episodes[0].byteOffset).toBeGreaterThanOrEqual(16221);
      expect(p.episodes[0].byteOffset).toBeLessThan(16285);
    }
  });

  it("emits one speed byte per second for every episode", () => {
    for (const p of [p0732, p0817]) {
      for (const e of p.episodes) {
        expect(e.sampleCount).toBeGreaterThanOrEqual(10);
        expect(e.sampleCount).toBeLessThanOrEqual(152);
        expect(e.samples.length).toBe(e.sampleCount * 60);
        expect(e.durationSec).toBe(e.sampleCount * 60);
      }
    }
  });

  it("keeps speed samples within a sane domain", () => {
    for (const p of [p0732, p0817]) {
      let fileMax = 0;
      for (const e of p.episodes) {
        for (const v of e.samples) {
          expect(v).toBeLessThanOrEqual(130);
          if (v > fileMax) fileMax = v;
        }
        expect(e.maxSpeedKmh).toBeLessThanOrEqual(130);
      }
      expect(fileMax).toBeLessThanOrEqual(95);
    }
  });

  it("derives the deadline clock from inside the file (MAX block ts)", () => {
    expect(p0732.lastActivityAt?.toISOString()).toBe("2026-05-28T07:28:00.000Z");
    expect(p0817.lastActivityAt?.toISOString()).toBe("2026-05-28T08:06:00.000Z");
    expect(p0732.coverageStart?.toISOString()).toBe("2026-05-21T07:56:00.000Z");
    expect(p0817.coverageStart?.toISOString()).toBe("2026-05-21T08:40:00.000Z");
    // Later download => later last activity.
    expect(p0817.lastActivityAt!.getTime()).toBeGreaterThan(
      p0732.lastActivityAt!.getTime(),
    );
  });

  it("extracts the documented identity from both fixtures", () => {
    for (const p of [p0732, p0817]) {
      const id = p.identity;
      expect(id.cardNumber).toBe("DF00031982670001");
      expect(id.cardNumber).toMatch(CARD_NUMBER_RE);
      expect(id.vuSerials).toEqual(expect.arrayContaining([VU_A, VU_B]));
      for (const vu of id.vuSerials) expect(vu).toMatch(VU_SERIAL_RE);
      expect(id.vin).toBe("WMA80JZZ5TM974079");
      expect(id.registration).toBe("MH 54");
      expect(id.driverName).toBe("Gerd Walter");
      expect(id.companyName).toContain("M. Huhs");
      expect(id.companyName).toContain("Fuhrunternehmen GmbH");
      expect(id.manufacturer).toContain("MAN Truck & Bus SE");
    }
  });

  it("decodes the driver-card expiry from the binary card record", () => {
    for (const p of [p0732, p0817]) {
      expect(p.identity.cardExpiryDate?.toISOString()).toBe("2029-08-28T23:59:59.000Z");
    }
  });

  it("extracts the workshop/company card recorded on the VU", () => {
    for (const p of [p0732, p0817]) {
      expect(p.identity.workshopCardNumber).toBe("DW00000778885003");
    }
  });

  it("flags the second download as a probable duplicate of the first", () => {
    expect(isProbableDuplicate(p0817, [p0732])).toBe(true);

    // Negative control: same window but a different vehicle unit.
    const otherVu: ParsedTachoFile = {
      ...p0732,
      identity: { ...p0732.identity, vuSerials: ["DU99999999999999"] },
    };
    expect(isProbableDuplicate(p0817, [otherVu])).toBe(false);

    // Negative control: same vehicle, non-overlapping earlier window.
    const oldWindow: ParsedTachoFile = {
      ...p0732,
      coverageStart: new Date("2025-01-01T00:00:00.000Z"),
      coverageEnd: new Date("2025-01-02T00:00:00.000Z"),
      lastActivityAt: new Date("2025-01-02T00:00:00.000Z"),
    };
    expect(isProbableDuplicate(p0817, [oldWindow])).toBe(false);
  });

  it("returns ERROR (never throws) for an unparseable buffer", () => {
    expect(parseDdd(fixture("0732").subarray(0, 100)).parseStatus).toBe("ERROR");
    expect(parseDdd(Buffer.alloc(0)).parseStatus).toBe("ERROR");
    const noEpisodes = parseDdd(Buffer.alloc(2000));
    expect(noEpisodes.parseStatus).toBe("ERROR");
    expect(noEpisodes.episodes).toHaveLength(0);
  });
});
