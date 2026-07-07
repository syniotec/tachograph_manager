import { prisma } from "../db/prisma";
import { parseDdd } from "../ddd/parse";
import type { ParseStatusValue } from "../ddd/types";

export interface IngestInput {
  companyId: number;
  buffer: Buffer;
  originalName: string;
  /** Where the raw .ddd lives. No object storage yet, so callers pass a sentinel
   *  (e.g. "seed://name" or "upload://name"); raw-file archival is deferred. */
  storagePath: string;
  uploadedById?: string | null;
}

export interface IngestResult {
  tachoFileId: string;
  parseStatus: ParseStatusValue;
  /** false when an identical download was already on file (skipped). */
  created: boolean;
  isProbableDuplicate: boolean;
  episodeCount: number;
  driverId: string | null;
  vehicleId: string | null;
}

function splitName(full: string | null): {
  firstName: string | null;
  lastName: string | null;
} {
  if (!full) return { firstName: null, lastName: null };
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: null, lastName: null };
  if (parts.length === 1) return { firstName: null, lastName: parts[0] };
  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

// Parse one .ddd buffer and fold it into the data model: upsert the vehicle and
// driver it names, record the TachoFile, and write one immutable DrivingSession
// per detected episode (speed payload stored as a 1-byte-per-km/h blob).
export async function ingestTachoFile(input: IngestInput): Promise<IngestResult> {
  const { companyId, buffer, originalName, storagePath, uploadedById } = input;
  const parsed = parseDdd(buffer);

  // ERROR files are still recorded (visible in lists), just without sessions.
  if (parsed.parseStatus === "ERROR") {
    const file = await prisma.tachoFile.create({
      data: {
        companyId,
        storagePath,
        originalName,
        fileSize: buffer.length,
        uploadedById: uploadedById ?? null,
        parseStatus: "ERROR",
        parseError: parsed.parseError,
      },
    });
    return {
      tachoFileId: file.id,
      parseStatus: "ERROR",
      created: true,
      isProbableDuplicate: false,
      episodeCount: 0,
      driverId: null,
      vehicleId: null,
    };
  }

  // One physical vehicle per file (shares VIN/registration); pick a stable
  // canonical serial so re-downloads of the same unit map to the same Vehicle.
  const vuSerial = [...parsed.identity.vuSerials].sort()[0] ?? null;
  const cardNumber = parsed.identity.cardNumber;
  const { lastActivityAt, coverageStart } = parsed;

  // Idempotency: same unit + same last-activity instant == same download.
  if (vuSerial && lastActivityAt) {
    const existing = await prisma.tachoFile.findFirst({
      where: { companyId, vuSerial, lastActivityAt },
      select: { id: true, isProbableDuplicate: true },
    });
    if (existing) {
      const sessions = await prisma.drivingSession.findMany({
        where: { tachoFileId: existing.id },
        select: { vehicleId: true, driverId: true },
        take: 1,
      });
      return {
        tachoFileId: existing.id,
        parseStatus: parsed.parseStatus,
        created: false,
        isProbableDuplicate: existing.isProbableDuplicate,
        episodeCount: parsed.episodeCount,
        driverId: sessions[0]?.driverId ?? null,
        vehicleId: sessions[0]?.vehicleId ?? null,
      };
    }
  }

  // Probable duplicate: same unit, overlapping coverage window (a later download
  // re-covering minutes already on file). v1 keeps both, flags the newer one.
  let isProbableDuplicate = false;
  if (vuSerial && lastActivityAt && coverageStart) {
    const overlap = await prisma.tachoFile.findFirst({
      where: {
        companyId,
        vuSerial,
        parseStatus: "OK",
        coverageStart: { lte: lastActivityAt },
        lastActivityAt: { gte: coverageStart },
      },
      select: { id: true },
    });
    isProbableDuplicate = Boolean(overlap);
  }

  const { firstName, lastName } = splitName(parsed.identity.driverName);

  const result = await prisma.$transaction(async (tx) => {
    const vehicle = vuSerial
      ? await tx.vehicle.upsert({
          where: { companyId_vuSerial: { companyId, vuSerial } },
          create: {
            companyId,
            vuSerial,
            vin: parsed.identity.vin,
            registration: parsed.identity.registration,
            manufacturer: parsed.identity.manufacturer,
          },
          // Backfill identity fields if a prior file lacked them; never null out.
          update: {
            vin: parsed.identity.vin ?? undefined,
            registration: parsed.identity.registration ?? undefined,
            manufacturer: parsed.identity.manufacturer ?? undefined,
          },
        })
      : null;

    const driver = cardNumber
      ? await tx.driver.upsert({
          where: { companyId_cardNumber: { companyId, cardNumber } },
          create: {
            companyId,
            cardNumber,
            cardExpiryDate: parsed.identity.cardExpiryDate,
            firstName,
            lastName,
            isStub: false,
          },
          // Backfill identity fields if a prior file lacked them; never null out.
          update: {
            cardExpiryDate: parsed.identity.cardExpiryDate ?? undefined,
            firstName: firstName ?? undefined,
            lastName: lastName ?? undefined,
          },
        })
      : null;

    const file = await tx.tachoFile.create({
      data: {
        companyId,
        storagePath,
        originalName,
        fileSize: buffer.length,
        uploadedById: uploadedById ?? null,
        parseStatus: parsed.parseStatus,
        parseError: parsed.parseError,
        lastActivityAt,
        coverageStart,
        episodeCount: parsed.episodeCount,
        totalSampleMinutes: parsed.totalSampleMinutes,
        isProbableDuplicate,
        vuSerial,
        cardNumber,
        workshopCardNumber: parsed.identity.workshopCardNumber,
        operatorName: parsed.identity.companyName,
        operatorAddress: parsed.identity.companyAddress,
      },
    });

    if (parsed.episodes.length > 0) {
      await tx.drivingSession.createMany({
        data: parsed.episodes.map((ep) => ({
          companyId,
          tachoFileId: file.id,
          vehicleId: vehicle?.id ?? null,
          driverId: driver?.id ?? null,
          startedAt: ep.startedAt,
          endedAt: ep.endedAt,
          durationSec: ep.durationSec,
          sampleCount: ep.sampleCount,
          maxSpeedKmh: ep.maxSpeedKmh,
          avgSpeedKmh: ep.avgSpeedKmh,
          hasOverspeed: ep.hasOverspeed,
          speedData: Buffer.from(ep.samples),
        })),
      });
    }

    return { fileId: file.id, vehicleId: vehicle?.id ?? null, driverId: driver?.id ?? null };
  });

  return {
    tachoFileId: result.fileId,
    parseStatus: parsed.parseStatus,
    created: true,
    isProbableDuplicate,
    episodeCount: parsed.episodeCount,
    driverId: result.driverId,
    vehicleId: result.vehicleId,
  };
}
