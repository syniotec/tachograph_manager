import {
  BLOCK_SIZE,
  MIN_EPISODE_BLOCKS,
  SAMPLES_PER_BLOCK,
  TS_MAX,
  TS_MIN,
} from "./types";

// A detected driving episode before speed stats are computed.
export interface RawEpisode {
  byteOffset: number;
  startTs: number; // Unix seconds of the first block
  endTs: number; // Unix seconds of the last block (its minute start)
  blockCount: number;
  samples: Uint8Array; // length === blockCount * SAMPLES_PER_BLOCK
}

export function isValidBlockTimestamp(buf: Buffer, off: number): boolean {
  if (off < 0 || off + 4 > buf.length) return false;
  const v = buf.readUInt32BE(off);
  return v >= TS_MIN && v <= TS_MAX;
}

// The file is a ring buffer: scan for maximal runs of blocks whose timestamps
// step by exactly +60s at a fixed +64-byte stride. Runs shorter than
// MIN_EPISODE_BLOCKS are coincidental payload matches and are skipped.
export function detectEpisodes(buf: Buffer): RawEpisode[] {
  const episodes: RawEpisode[] = [];
  let i = 0;

  while (i + BLOCK_SIZE <= buf.length) {
    if (!isValidBlockTimestamp(buf, i)) {
      i++;
      continue;
    }

    const startTs = buf.readUInt32BE(i);
    let prevTs = startTs;
    let blockCount = 1;
    let j = i + BLOCK_SIZE;

    while (j + BLOCK_SIZE <= buf.length && isValidBlockTimestamp(buf, j)) {
      const ts = buf.readUInt32BE(j);
      if (ts !== prevTs + 60) break;
      prevTs = ts;
      blockCount++;
      j += BLOCK_SIZE;
    }

    if (blockCount >= MIN_EPISODE_BLOCKS) {
      const samples = new Uint8Array(blockCount * SAMPLES_PER_BLOCK);
      for (let b = 0; b < blockCount; b++) {
        const base = i + b * BLOCK_SIZE + 4;
        buf.copy(samples, b * SAMPLES_PER_BLOCK, base, base + SAMPLES_PER_BLOCK);
      }
      episodes.push({ byteOffset: i, startTs, endTs: prevTs, blockCount, samples });
      i = j; // resume past the consumed run
      continue;
    }

    i++;
  }

  return episodes;
}
