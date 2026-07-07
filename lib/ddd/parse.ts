import { extractIdentity } from "./identity";
import { detectEpisodes } from "./sections";
import {
  BLOCK_SIZE,
  DrivingEpisode,
  OVERSPEED_KMH,
  ParsedTachoFile,
  SAMPLES_PER_BLOCK,
} from "./types";

// Below this a buffer cannot hold the identity header plus one episode.
const MIN_FILE_SIZE = 512;

function errorResult(message: string): ParsedTachoFile {
  return {
    identity: {
      cardNumber: null,
      cardExpiryDate: null,
      vuSerials: [],
      workshopCardNumber: null,
      vin: null,
      registration: null,
      driverName: null,
      companyName: null,
      companyAddress: null,
      manufacturer: null,
    },
    episodes: [],
    coverageStart: null,
    coverageEnd: null,
    lastActivityAt: null,
    episodeCount: 0,
    totalSampleMinutes: 0,
    parseStatus: "ERROR",
    parseError: message,
  };
}

// Never throws — ingest relies on a status, not an exception.
export function parseDdd(buffer: Buffer): ParsedTachoFile {
  if (!buffer || buffer.length < MIN_FILE_SIZE) {
    return errorResult("File too small to be a valid .ddd download");
  }

  const raw = detectEpisodes(buffer);
  if (raw.length === 0) {
    return errorResult("No driving episodes found");
  }

  const last = raw[raw.length - 1];
  const footerStart = last.byteOffset + last.blockCount * BLOCK_SIZE;
  const identity = extractIdentity(buffer, footerStart);

  const episodes: DrivingEpisode[] = raw.map((e) => {
    let max = 0;
    let sum = 0;
    let hasOverspeed = false;
    for (let k = 0; k < e.samples.length; k++) {
      const v = e.samples[k];
      sum += v;
      if (v > max) max = v;
      if (v > OVERSPEED_KMH) hasOverspeed = true;
    }
    const sampleCount = e.blockCount;
    return {
      byteOffset: e.byteOffset,
      startedAt: new Date(e.startTs * 1000),
      endedAt: new Date((e.endTs + 59) * 1000),
      sampleCount,
      durationSec: sampleCount * SAMPLES_PER_BLOCK,
      maxSpeedKmh: max,
      avgSpeedKmh: e.samples.length > 0 ? sum / e.samples.length : 0,
      hasOverspeed,
      samples: e.samples,
    };
  });

  const coverageStartTs = Math.min(...raw.map((e) => e.startTs));
  const lastActivityTs = Math.max(...raw.map((e) => e.endTs));

  return {
    identity,
    episodes,
    coverageStart: new Date(coverageStartTs * 1000),
    coverageEnd: new Date(lastActivityTs * 1000),
    lastActivityAt: new Date(lastActivityTs * 1000),
    episodeCount: episodes.length,
    totalSampleMinutes: raw.reduce((a, e) => a + e.blockCount, 0),
    parseStatus: "OK",
    parseError: null,
  };
}

// Same vehicle unit + overlapping coverage window => the later download
// re-covers minutes already on file. v1 keeps both and shows an amber banner.
export function isProbableDuplicate(
  incoming: ParsedTachoFile,
  existing: ParsedTachoFile[],
): boolean {
  const { coverageStart, lastActivityAt } = incoming;
  if (!coverageStart || !lastActivityAt) return false;
  const incomingVus = incoming.identity.vuSerials;

  return existing.some((e) => {
    if (!e.coverageStart || !e.lastActivityAt) return false;
    const sharesVu = incomingVus.some((v) => e.identity.vuSerials.includes(v));
    if (!sharesVu) return false;
    return coverageStart <= e.lastActivityAt && e.coverageStart <= lastActivityAt;
  });
}
