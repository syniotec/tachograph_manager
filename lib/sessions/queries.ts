import { prisma } from "@/lib/db/prisma";

// One row in the sessions list. Deliberately omits speedData: the blob is never
// loaded for lists/summaries — only the per-session detail view reads it. All
// other scalar/identity fields are carried so the dense table view (item 6) can
// give every attribute its own column without a second query.
export interface SessionListItem {
  id: string;
  startedAt: Date;
  endedAt: Date;
  durationSec: number;
  sampleCount: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  hasOverspeed: boolean;
  /** Source file overlaps another in time → this session may be a re-import. */
  isProbableDuplicate: boolean;
  /** Original filename of the .ddd download this session was decoded from. */
  sourceName: string;
  vehicle: {
    registration: string | null;
    vuSerial: string | null;
    vin: string | null;
    manufacturer: string | null;
  } | null;
  driver: {
    firstName: string | null;
    lastName: string | null;
    isStub: boolean;
    cardNumber: string | null;
  } | null;
}

export async function listSessions(
  companyId: number,
  limit?: number,
  filter?: { vehicleId?: string; driverId?: string },
): Promise<SessionListItem[]> {
  const rows = await prisma.drivingSession.findMany({
    where: {
      companyId,
      vehicleId: filter?.vehicleId,
      driverId: filter?.driverId,
    },
    orderBy: { startedAt: "desc" },
    take: limit,
    select: {
      id: true,
      startedAt: true,
      endedAt: true,
      durationSec: true,
      sampleCount: true,
      maxSpeedKmh: true,
      avgSpeedKmh: true,
      hasOverspeed: true,
      vehicle: {
        select: { registration: true, vuSerial: true, vin: true, manufacturer: true },
      },
      driver: {
        select: { firstName: true, lastName: true, isStub: true, cardNumber: true },
      },
      // The duplicate signal + source filename live on the source file; flatten
      // them onto the row so the list needs no second query.
      tachoFile: { select: { isProbableDuplicate: true, originalName: true } },
    },
  });

  return rows.map(({ tachoFile, ...rest }) => ({
    ...rest,
    isProbableDuplicate: tachoFile.isProbableDuplicate,
    sourceName: tachoFile.originalName,
  }));
}

export interface SessionDetail extends SessionListItem {
  /** Decoded km/h samples, one per second (length === sampleCount * 60). */
  speed: number[];
  source: {
    originalName: string;
    isProbableDuplicate: boolean;
    coverageStart: Date | null;
    lastActivityAt: Date | null;
  };
}

// The only query that touches the speed blob. Loads exactly one row and decodes
// its bytea payload (1 byte per km/h sample at 1 Hz) into a plain number[] the
// chart client component can consume.
export async function getSessionDetail(
  companyId: number,
  id: string,
): Promise<SessionDetail | null> {
  const s = await prisma.drivingSession.findFirst({
    where: { id, companyId },
    select: {
      id: true,
      startedAt: true,
      endedAt: true,
      durationSec: true,
      sampleCount: true,
      maxSpeedKmh: true,
      avgSpeedKmh: true,
      hasOverspeed: true,
      speedData: true,
      vehicle: {
        select: {
          registration: true,
          vuSerial: true,
          vin: true,
          manufacturer: true,
        },
      },
      driver: {
        select: {
          firstName: true,
          lastName: true,
          isStub: true,
          cardNumber: true,
        },
      },
      tachoFile: {
        select: {
          originalName: true,
          isProbableDuplicate: true,
          coverageStart: true,
          lastActivityAt: true,
        },
      },
    },
  });

  if (!s) return null;

  const { speedData, tachoFile, ...rest } = s;
  return {
    ...rest,
    speed: Array.from(speedData),
    isProbableDuplicate: tachoFile.isProbableDuplicate,
    sourceName: tachoFile.originalName,
    source: {
      originalName: tachoFile.originalName,
      isProbableDuplicate: tachoFile.isProbableDuplicate,
      coverageStart: tachoFile.coverageStart,
      lastActivityAt: tachoFile.lastActivityAt,
    },
  };
}
