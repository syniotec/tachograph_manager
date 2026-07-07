// One-off backfill: the mock-fleet speed generator used to clamp a driftless
// random walk at `avgTarget + 12`, which pinned the trace flat against that
// ceiling — a visible shelf at 50 km/h for slow sessions (see the fix in
// buildSpeedSamples in seed-mock-fleet.ts). This rewrites the speed blob of every
// already-seeded mock session with the corrected mean-reverting generator,
// preserving each session's duration, average target and overspeed flag so the
// overall fleet (and the violations recomputed afterwards) stays consistent.
//
// Touches ONLY mock sessions (tachoFile.storagePath starts with
// `seed://mock-fleet/`); the two real .ddd fixtures are left untouched.
// Run: npx tsx prisma/regenerate-mock-speed.ts   (then: pnpm db:compute-violations)
import { OVERSPEED_KMH } from "../lib/ddd/types";
import { prisma } from "../lib/db/prisma";

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Kept in sync with buildSpeedSamples in seed-mock-fleet.ts.
function buildSpeedSamples(durationSec: number, avgTarget: number, forceOverspeed: boolean): Uint8Array {
  const ceil = forceOverspeed ? 130 : OVERSPEED_KMH - 2;
  const samples = new Uint8Array(durationSec);
  let v = avgTarget;
  for (let i = 0; i < durationSec; i++) {
    v += rand(-3, 3) + (avgTarget - v) * 0.08;
    if (v < 0) v = 0;
    if (v > ceil) v = ceil;
    samples[i] = Math.round(v);
  }
  if (forceOverspeed) {
    const start = rand(0, Math.max(0, durationSec - 45));
    for (let k = 0; k < 30 && start + k < durationSec; k++) {
      samples[start + k] = rand(OVERSPEED_KMH + 1, OVERSPEED_KMH + 15);
    }
  }
  return samples;
}

function summarize(samples: Uint8Array): { max: number; avg: number; hasOverspeed: boolean } {
  let max = 0;
  let sum = 0;
  let hasOverspeed = false;
  for (const v of samples) {
    sum += v;
    if (v > max) max = v;
    if (v > OVERSPEED_KMH) hasOverspeed = true;
  }
  return { max, avg: samples.length > 0 ? sum / samples.length : 0, hasOverspeed };
}

async function main() {
  const sessions = await prisma.drivingSession.findMany({
    where: { tachoFile: { storagePath: { startsWith: "seed://mock-fleet/" } } },
    select: { id: true, durationSec: true, avgSpeedKmh: true, hasOverspeed: true },
  });
  console.log(`Regenerating speed for ${sessions.length} mock sessions…`);

  let done = 0;
  for (const s of sessions) {
    // Reuse the session's own character: its (previously clip-depressed) average
    // becomes the new target, and whether it was a forced-overspeed session is
    // preserved so the flagged set — and thus the violation landscape — is stable.
    const avgTarget = Math.min(78, Math.max(30, Math.round(s.avgSpeedKmh)));
    const samples = buildSpeedSamples(s.durationSec, avgTarget, s.hasOverspeed);
    const { max, avg, hasOverspeed } = summarize(samples);
    await prisma.drivingSession.update({
      where: { id: s.id },
      data: { speedData: Buffer.from(samples), maxSpeedKmh: max, avgSpeedKmh: avg, hasOverspeed },
    });
    if (++done % 100 === 0) console.log(`  ${done}/${sessions.length}`);
  }
  console.log(`Done. ${done} sessions rewritten.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
