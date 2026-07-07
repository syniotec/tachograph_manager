import { describe, expect, it } from "vitest";
import { fineBreak, fineDrivingOverrun, fineRestShortfall } from "./fines";

// Rates cross-checked against the bundeseinheitlicher Bußgeldkatalog (Lenk- und
// Ruhezeiten, 2026): driver base rate, operator (COMPANY) pays 3×.
describe("fineDrivingOverrun (per started ½h; 30→60 € driver, tiered at 2h)", () => {
  it("charges one started unit even for a 1-minute overrun", () => {
    expect(fineDrivingOverrun(1, "DRIVER")).toBe(30);
  });
  it("keeps the base rate through the first 2 hours", () => {
    expect(fineDrivingOverrun(120, "DRIVER")).toBe(4 * 30); // 4 half-hours
  });
  it("charges the higher rate only for half-hours beyond 2h", () => {
    expect(fineDrivingOverrun(121, "DRIVER")).toBe(4 * 30 + 1 * 60); // 5th unit @60
  });
  it("bills the operator at 3× on the same overrun", () => {
    expect(fineDrivingOverrun(30, "COMPANY")).toBe(90);
    expect(fineDrivingOverrun(121, "COMPANY")).toBe(4 * 90 + 1 * 180);
  });
});

describe("fineBreak (per started 15 min; flat 30 € driver)", () => {
  it("charges per started quarter-hour", () => {
    expect(fineBreak(15, "DRIVER")).toBe(30);
    expect(fineBreak(16, "DRIVER")).toBe(60); // rounds up to 2 units
  });
  it("bills the operator at 3×", () => {
    expect(fineBreak(15, "COMPANY")).toBe(90);
  });
});

describe("fineRestShortfall (per started hour; tiered 30 flat → 30/h → 60/h)", () => {
  it("is a flat base rate up to 1 hour short", () => {
    expect(fineRestShortfall(60, "DRIVER")).toBe(30);
  });
  it("charges per started hour up to 3 hours short", () => {
    expect(fineRestShortfall(180, "DRIVER")).toBe(3 * 30);
  });
  it("charges the higher rate for hours past the third", () => {
    expect(fineRestShortfall(181, "DRIVER")).toBe(3 * 30 + 1 * 60); // 4th hour @60
  });
  it("bills the operator at 3×", () => {
    expect(fineRestShortfall(240, "COMPANY")).toBe(3 * 90 + 1 * 180);
  });
});
