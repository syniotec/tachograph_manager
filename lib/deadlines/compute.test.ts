import { describe, expect, it } from "vitest";
import {
  addDays,
  computeStatus,
  daysUntil,
  INTERVAL_DAYS,
  MS_PER_DAY,
  WARNING_DAYS,
} from "./compute";

// Fixed reference point so every assertion is deterministic.
const NOW = new Date("2026-05-29T12:00:00Z");

describe("addDays / daysUntil", () => {
  it("adds whole days in UTC", () => {
    expect(addDays(NOW, 28).toISOString()).toBe("2026-06-26T12:00:00.000Z");
    expect(addDays(NOW, -1).toISOString()).toBe("2026-05-28T12:00:00.000Z");
  });

  it("floors the day countdown", () => {
    // 1.5 days ahead -> still 1 whole day remaining.
    expect(daysUntil(new Date(NOW.getTime() + 1.5 * MS_PER_DAY), NOW)).toBe(1);
    // exactly the same instant -> 0.
    expect(daysUntil(NOW, NOW)).toBe(0);
    // in the past -> negative.
    expect(daysUntil(new Date(NOW.getTime() - MS_PER_DAY), NOW)).toBe(-1);
  });
});

describe("computeStatus", () => {
  it("is INCOMPLETE with no basis, regardless of type", () => {
    for (const type of [
      "DRIVER_CARD_DOWNLOAD",
      "DRIVER_CARD_EXPIRY",
      "VEHICLE_MASS_STORAGE",
      "CALIBRATION_57B",
    ] as const) {
      const r = computeStatus(type, null, NOW);
      expect(r.status).toBe("INCOMPLETE");
      expect(r.nextDueAt).toBeNull();
      expect(r.intervalDays).toBe(INTERVAL_DAYS[type]);
    }
  });

  it("is OK when comfortably within the interval", () => {
    // Driver card downloaded today -> due in 28 days, well past the 7-day window.
    const r = computeStatus("DRIVER_CARD_DOWNLOAD", NOW, NOW);
    expect(r.status).toBe("OK");
    expect(r.nextDueAt?.toISOString()).toBe(
      addDays(NOW, INTERVAL_DAYS.DRIVER_CARD_DOWNLOAD).toISOString(),
    );
  });

  it("flips to WARNING inside the warning window", () => {
    // Downloaded 22 days ago -> 6 days remaining (<= 7-day window) -> WARNING.
    const basis = addDays(NOW, -(INTERVAL_DAYS.DRIVER_CARD_DOWNLOAD - 6));
    const r = computeStatus("DRIVER_CARD_DOWNLOAD", basis, NOW);
    expect(daysUntil(r.nextDueAt!, NOW)).toBe(6);
    expect(r.status).toBe("WARNING");
  });

  it("treats the exact warning boundary as WARNING", () => {
    // remaining === WARNING_DAYS -> WARNING (boundary is inclusive).
    const basis = addDays(
      NOW,
      -(INTERVAL_DAYS.DRIVER_CARD_DOWNLOAD - WARNING_DAYS.DRIVER_CARD_DOWNLOAD),
    );
    const r = computeStatus("DRIVER_CARD_DOWNLOAD", basis, NOW);
    expect(daysUntil(r.nextDueAt!, NOW)).toBe(WARNING_DAYS.DRIVER_CARD_DOWNLOAD);
    expect(r.status).toBe("WARNING");
  });

  it("stays OK one day before the warning window opens", () => {
    const basis = addDays(
      NOW,
      -(INTERVAL_DAYS.DRIVER_CARD_DOWNLOAD - (WARNING_DAYS.DRIVER_CARD_DOWNLOAD + 1)),
    );
    const r = computeStatus("DRIVER_CARD_DOWNLOAD", basis, NOW);
    expect(daysUntil(r.nextDueAt!, NOW)).toBe(WARNING_DAYS.DRIVER_CARD_DOWNLOAD + 1);
    expect(r.status).toBe("OK");
  });

  it("is OVERDUE once the due date has passed", () => {
    // Downloaded 40 days ago, interval 28 -> 12 days overdue.
    const basis = addDays(NOW, -40);
    const r = computeStatus("DRIVER_CARD_DOWNLOAD", basis, NOW);
    expect(daysUntil(r.nextDueAt!, NOW)).toBeLessThan(0);
    expect(r.status).toBe("OVERDUE");
  });

  it("is OVERDUE the moment the countdown goes negative", () => {
    // Due was ~12h ago -> daysUntil floors to -1 -> OVERDUE.
    const basis = addDays(NOW, -INTERVAL_DAYS.DRIVER_CARD_DOWNLOAD - 0.5);
    const r = computeStatus("DRIVER_CARD_DOWNLOAD", basis, NOW);
    expect(r.status).toBe("OVERDUE");
  });

  it("is WARNING exactly on the due date (0 days remaining)", () => {
    const basis = addDays(NOW, -INTERVAL_DAYS.VEHICLE_MASS_STORAGE);
    const r = computeStatus("VEHICLE_MASS_STORAGE", basis, NOW);
    expect(daysUntil(r.nextDueAt!, NOW)).toBe(0);
    expect(r.status).toBe("WARNING");
  });

  it("uses the §57b 2-year interval and its wider warning window", () => {
    expect(INTERVAL_DAYS.CALIBRATION_57B).toBe(730);
    // Calibrated 700 days ago -> 30 days remaining == warning window -> WARNING.
    const basis = addDays(NOW, -(INTERVAL_DAYS.CALIBRATION_57B - WARNING_DAYS.CALIBRATION_57B));
    const r = computeStatus("CALIBRATION_57B", basis, NOW);
    expect(daysUntil(r.nextDueAt!, NOW)).toBe(WARNING_DAYS.CALIBRATION_57B);
    expect(r.status).toBe("WARNING");
  });

  it("treats DRIVER_CARD_EXPIRY as a fixed due date (interval 0 -> due == expiry)", () => {
    expect(INTERVAL_DAYS.DRIVER_CARD_EXPIRY).toBe(0);
    // The card's expiry date IS the due date — no interval is added.
    const expiry = addDays(NOW, 90);
    const r = computeStatus("DRIVER_CARD_EXPIRY", expiry, NOW);
    expect(r.nextDueAt?.toISOString()).toBe(expiry.toISOString());
    expect(r.status).toBe("OK"); // 90 days out, past the 60-day warning window
    // Exactly on the warning boundary (60 days out) -> WARNING.
    expect(
      computeStatus("DRIVER_CARD_EXPIRY", addDays(NOW, WARNING_DAYS.DRIVER_CARD_EXPIRY), NOW).status,
    ).toBe("WARNING");
    // Already expired -> OVERDUE.
    expect(computeStatus("DRIVER_CARD_EXPIRY", addDays(NOW, -1), NOW).status).toBe("OVERDUE");
  });

  it("reflects the demo state: yesterday's file -> OK driver/vehicle clocks", () => {
    // Fixtures' lastActivityAt is 2026-05-28; now is 2026-05-29.
    const basis = new Date("2026-05-28T08:06:00Z");
    expect(computeStatus("DRIVER_CARD_DOWNLOAD", basis, NOW).status).toBe("OK");
    expect(computeStatus("VEHICLE_MASS_STORAGE", basis, NOW).status).toBe("OK");
  });
});
