import { randomInt } from "crypto";
import { BookingStatus, Prisma } from "@prisma/client";
import { CINEMA_CAPACITY, SEAT_LOCK_DURATION_SECONDS } from "@/lib/cinema-layout";
import { prisma } from "@/lib/prisma";

export type SeatOccupancyStatus =
  | "AVAILABLE"
  | "OCCUPIED"
  | "LOCKED"
  | "LOCKED_BY_ME";

export interface SeatMapItem {
  id: string;
  code: string;
  rowLabel: string;
  rowIndex: number;
  seatNumber: number;
  block: "LEFT" | "RIGHT";
  zone: "LEFT_MAIN" | "LEFT_REAR" | "RIGHT_FRONT" | "RIGHT_PMR_AISLE" | "RIGHT_REAR";
  gridRow: number;
  gridCol: number;
  type: "STANDARD" | "PMR";
  isAisleAdjacent: boolean;
  status: SeatOccupancyStatus;
  lockExpiresAt: string | null;
}

export async function purgeExpiredLocks(
  tx: Prisma.TransactionClient | typeof prisma,
  sessionId?: string
) {
  await tx.seatLock.deleteMany({
    where: {
      ...(sessionId ? { sessionId } : {}),
      expiresAt: { lte: new Date() },
    },
  });
}

export async function getSessionSeatMap(
  sessionId: string,
  viewerLockToken?: string | null
) {
  await purgeExpiredLocks(prisma, sessionId);

  const [session, seats, bookedItems, activeLocks] = await Promise.all([
    prisma.session.findUnique({
      where: { id: sessionId },
      include: { movie: true },
    }),
    prisma.seat.findMany({
      orderBy: { sortOrder: "asc" },
    }),
    prisma.bookingItem.findMany({
      where: {
        sessionId,
        itemType: "TICKET",
        seatId: { not: null },
        booking: { status: BookingStatus.CONFIRMED },
      },
      select: { seatId: true },
    }),
    prisma.seatLock.findMany({
      where: {
        sessionId,
        expiresAt: { gt: new Date() },
      },
      select: {
        seatId: true,
        lockToken: true,
        expiresAt: true,
      },
    }),
  ]);

  if (!session) {
    return null;
  }

  const occupiedSeatIds = new Set(
    bookedItems.map((b) => b.seatId).filter((id): id is string => Boolean(id))
  );

  const lockBySeatId = new Map(
    activeLocks.map((lock) => [lock.seatId, lock])
  );

  let myLockExpiresAt: string | null = null;
  let occupiedCount = 0;
  let lockedCount = 0;

  const seatMap: SeatMapItem[] = seats.map((seat) => {
    let status: SeatOccupancyStatus = "AVAILABLE";
    let lockExpiresAt: string | null = null;

    if (occupiedSeatIds.has(seat.id)) {
      status = "OCCUPIED";
      occupiedCount++;
    } else {
      const lock = lockBySeatId.get(seat.id);
      if (lock) {
        lockExpiresAt = lock.expiresAt.toISOString();
        lockedCount++;
        if (viewerLockToken && lock.lockToken === viewerLockToken) {
          status = "LOCKED_BY_ME";
          if (!myLockExpiresAt || lockExpiresAt > myLockExpiresAt) {
            myLockExpiresAt = lockExpiresAt;
          }
        } else {
          status = "LOCKED";
        }
      }
    }

    return {
      id: seat.id,
      code: seat.code,
      rowLabel: seat.rowLabel,
      rowIndex: seat.rowIndex,
      seatNumber: seat.seatNumber,
      block: seat.block,
      zone: seat.zone,
      gridRow: seat.gridRow,
      gridCol: seat.gridCol,
      type: seat.type,
      isAisleAdjacent: seat.isAisleAdjacent,
      status,
      lockExpiresAt,
    };
  });

  const totalCount = seatMap.length || CINEMA_CAPACITY;
  const availableCount = Math.max(0, totalCount - occupiedCount - lockedCount);

  return {
    session,
    seats: seatMap,
    myLockExpiresAt,
    lockDurationSeconds: SEAT_LOCK_DURATION_SECONDS,
    stats: {
      totalCount,
      occupiedCount,
      lockedCount,
      availableCount,
    },
  };
}

export async function findOverlappingSession(
  startsAt: Date,
  endsAt: Date,
  excludeSessionId?: string
) {
  const CLEANING_BUFFER_MS = 15 * 60_000;
  const bufferedStart = new Date(startsAt.getTime() - CLEANING_BUFFER_MS);
  const bufferedEnd = new Date(endsAt.getTime() + CLEANING_BUFFER_MS);

  return prisma.session.findFirst({
    where: {
      isActive: true,
      ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
      startsAt: { lt: bufferedEnd },
      endsAt: { gt: bufferedStart },
    },
    include: { movie: { select: { title: true } } },
  });
}

export function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export async function withSqliteRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 4
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (error) {
      attempt++;
      const isTransientSqlite =
        (error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === "P2034" || error.code === "P1008")) ||
        (error instanceof Error &&
          /database is locked|SQLITE_BUSY/i.test(error.message));

      if (!isTransientSqlite || attempt >= maxAttempts) {
        throw error;
      }

      const backoffMs = 25 * attempt + Math.floor(Math.random() * 25);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
}

export function generateBookingCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let partA = "";
  let partB = "";
  for (let i = 0; i < 4; i++) {
    partA += chars[randomInt(0, chars.length)];
    partB += chars[randomInt(0, chars.length)];
  }
  return `ALH-${partA}-${partB}`;
}
