import { z } from "zod";

// .ddd minute block: [4-byte BE Unix timestamp][60 × 1-byte km/h sample] at 1 Hz.
export const BLOCK_SIZE = 64;
export const SAMPLES_PER_BLOCK = 60;
// An "episode" is a maximal run of consecutive +60s blocks; shorter runs are
// treated as ring-buffer noise, not real trips.
export const MIN_EPISODE_BLOCKS = 10;
// EU large-goods-vehicle motorway limit; a sample above this is an overspeed second.
export const OVERSPEED_KMH = 90;

// Plausible block-timestamp window (Unix seconds). Guards against parsing speed
// payload bytes as timestamps. Widen if fixtures from other years appear.
export const TS_MIN = Math.floor(Date.UTC(2025, 0, 1) / 1000);
export const TS_MAX = Math.floor(Date.UTC(2027, 11, 31, 23, 59, 59) / 1000);

export const CARD_NUMBER_RE = /^[A-Z]{2}[0-9]{14}$/;
export const VU_SERIAL_RE = /^D[UW][0-9]{14}$/;

export const ParseStatusSchema = z.enum(["OK", "PARTIAL", "ERROR"]);
export type ParseStatusValue = z.infer<typeof ParseStatusSchema>;

export const TachoIdentitySchema = z.object({
  cardNumber: z.string().regex(CARD_NUMBER_RE).nullable(),
  // Driver-card expiry, decoded from the binary card insertion/withdrawal record
  // (the 4-byte TimeReal after the card number + generation byte). Null when the
  // record isn't present or the decoded value is out of range.
  cardExpiryDate: z.date().nullable(),
  vuSerials: z.array(z.string().regex(VU_SERIAL_RE)),
  // Workshop/company card (D[WC] prefix) recorded in the VU download — distinct
  // from the DU vehicle-unit serial and the DF driver card.
  workshopCardNumber: z.string().nullable(),
  vin: z.string().nullable(),
  registration: z.string().nullable(),
  driverName: z.string().nullable(),
  companyName: z.string().nullable(),
  companyAddress: z.string().nullable(),
  manufacturer: z.string().nullable(),
});
export type TachoIdentity = z.infer<typeof TachoIdentitySchema>;

export const DrivingEpisodeSchema = z.object({
  byteOffset: z.number().int().nonnegative(),
  startedAt: z.date(),
  endedAt: z.date(), // last block ts + 59s
  sampleCount: z.number().int().positive(), // number of 1-minute blocks
  durationSec: z.number().int().positive(), // sampleCount * SAMPLES_PER_BLOCK
  maxSpeedKmh: z.number().int().nonnegative(),
  avgSpeedKmh: z.number().nonnegative(),
  hasOverspeed: z.boolean(),
  // length === sampleCount * SAMPLES_PER_BLOCK
  samples: z.custom<Uint8Array>((v) => v instanceof Uint8Array),
});
export type DrivingEpisode = z.infer<typeof DrivingEpisodeSchema>;

export const ParsedTachoFileSchema = z.object({
  identity: TachoIdentitySchema,
  episodes: z.array(DrivingEpisodeSchema),
  coverageStart: z.date().nullable(), // MIN block ts (data-range caveat banner)
  coverageEnd: z.date().nullable(),
  lastActivityAt: z.date().nullable(), // MAX block ts — deadline clock basis
  episodeCount: z.number().int().nonnegative(),
  totalSampleMinutes: z.number().int().nonnegative(),
  parseStatus: ParseStatusSchema,
  parseError: z.string().nullable(),
});
export type ParsedTachoFile = z.infer<typeof ParsedTachoFileSchema>;
