import { describe, expect, it } from "vitest";
import { deadlinesToCsv, escapeCsv } from "./csv";
import type { DeadlineRow } from "./queries";

function row(over: Partial<DeadlineRow>): DeadlineRow {
  return {
    id: "d1",
    type: "DRIVER_CARD_DOWNLOAD",
    status: "OK",
    lastCompletedAt: new Date("2026-05-28T08:06:00Z"),
    nextDueAt: new Date("2026-06-25T08:06:00Z"),
    intervalDays: 28,
    vehicleId: null,
    driverId: "drv1",
    vehicle: null,
    driver: { firstName: "Gerd", lastName: "Walter", isStub: false },
    ...over,
  };
}

describe("escapeCsv", () => {
  it("leaves plain values untouched", () => {
    expect(escapeCsv("Gerd Walter")).toBe("Gerd Walter");
  });

  it("quotes and doubles quotes when the value holds a separator or quote", () => {
    expect(escapeCsv("MH 54; alt")).toBe('"MH 54; alt"');
    expect(escapeCsv('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsv("line\nbreak")).toBe('"line\nbreak"');
  });
});

describe("deadlinesToCsv", () => {
  it("starts with a UTF-8 BOM and the German header", () => {
    const csv = deadlinesToCsv([]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe("Typ;Bezug;Basis;Fällig am;Status\r\n");
  });

  it("serialises a driver-card row with formatted dates", () => {
    const csv = deadlinesToCsv([row({})]);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe("Typ;Bezug;Basis;Fällig am;Status");
    expect(lines[1]).toBe("Fahrerkarte-Download;Gerd Walter;28.05.2026;25.06.2026;OK");
  });

  it("leaves basis and due empty for an INCOMPLETE §57b row", () => {
    const csv = deadlinesToCsv([
      row({
        type: "CALIBRATION_57B",
        status: "INCOMPLETE",
        lastCompletedAt: null,
        nextDueAt: null,
        driverId: null,
        driver: null,
        vehicleId: "v1",
        vehicle: { registration: "MH 54", vuSerial: "DU00000920439300" },
      }),
    ]);
    const cols = csv.slice(1).split("\r\n")[1].split(";");
    expect(cols).toEqual(["§57b-Prüfung", "MH 54", "", "", "Unvollständig"]);
  });

  it("quotes a subject containing the separator", () => {
    const csv = deadlinesToCsv([
      row({
        driverId: null,
        driver: null,
        vehicleId: "v1",
        vehicle: { registration: "MH 54; Anhänger", vuSerial: null },
        type: "VEHICLE_MASS_STORAGE",
      }),
    ]);
    expect(csv).toContain('"MH 54; Anhänger"');
  });
});
