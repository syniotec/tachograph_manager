import type { LiableParty } from "@prisma/client";

// ── Bußgeldkatalog (bundeseinheitlich) — 2026 base rates ─────────────────────
// Regulatory reference data fixed by law (FPersV / the harmonised EU 2016/403
// categories), NOT company bookkeeping — so it belongs in a compliance tool.
// Rates are per *angefangene* (started → rounded UP) unit. The operator
// (Unternehmer/Halter) pays 3× the driver on the same infringement; we attribute
// each violation to a single liable party (see rules.ts) and bill that party's
// column. Sources cross-checked against bussgeldkatalog.org / bussgeldkatalog.de
// (Lenk- und Ruhezeiten, 2026).
//
// These are the published *base* rates; real notices add fees and can escalate
// on repeat offences. The engine reports the base fine as a defensible estimate.

const OPERATOR_MULTIPLIER = 3; // Unternehmer pays 3× the driver on the same breach

function driverRate(rate: number, party: LiableParty): number {
  return party === "COMPANY" ? rate * OPERATOR_MULTIPLIER : rate;
}

// Round up to whole started units (halbe Stunde / 15 Min / Stunde).
function startedUnits(minutes: number, unit: number): number {
  return Math.max(1, Math.ceil(minutes / unit));
}

// Driving-time overrun (Art. 6): per started half-hour. 30 €/unit (driver) up to
// 2h over, 60 €/unit beyond — tiered, so the first 2h stay at the base rate.
export function fineDrivingOverrun(overByMinutes: number, party: LiableParty): number {
  const units = startedUnits(overByMinutes, 30);
  const baseUnits = Math.min(units, 4); // first 4 half-hours = 2h
  const highUnits = units - baseUnits;
  return baseUnits * driverRate(30, party) + highUnits * driverRate(60, party);
}

// Missing / late break (Art. 7): per started 15 minutes over the 4.5h run.
// 30 €/unit (driver), flat (no published tier).
export function fineBreak(overByMinutes: number, party: LiableParty): number {
  return startedUnits(overByMinutes, 15) * driverRate(30, party);
}

// Insufficient daily rest (Art. 8): shortfall from the full 11h requirement, per
// started hour. Up to 1h short → 30 € flat; up to 3h → 30 €/hour; beyond 3h →
// 60 €/hour for the hours past 3.
export function fineRestShortfall(shortByMinutes: number, party: LiableParty): number {
  const hours = startedUnits(shortByMinutes, 60);
  if (hours <= 1) return driverRate(30, party);
  const midHours = Math.min(hours, 3);
  const highHours = Math.max(0, hours - 3);
  return midHours * driverRate(30, party) + highHours * driverRate(60, party);
}
