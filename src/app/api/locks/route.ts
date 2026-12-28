import { NextRequest, NextResponse } from "next/server";
import { BookingStatus, Prisma } from "@prisma/client";
import { SEAT_LOCK_DURATION_SECONDS } from "@/lib/cinema-layout";
import { purgeExpiredLocks, withSqliteRetry } from "@/lib/cinema-service";
import { prisma } from "@/lib/prisma";

const MAX_SEATS_PER_LOCK = 10;

class LockConflictError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sessionId = String(body.sessionId ?? "").trim();
    const lockToken = String(body.lockToken ?? "").trim();
    const seatIds: string[] = Array.isArray(body.seatIds)
      ? Array.from(
          new Set(
            (body.seatIds as unknown[])
              .map((id) => String(id).trim())
              .filter(Boolean)
          )
        )
      : [];

    if (!sessionId || !lockToken) {
      return NextResponse.json(
        { error: "Falten identificadors de sessió o token de bloqueig." },
        { status: 400 }
      );
    }

    if (seatIds.length === 0) {
      return NextResponse.json(
        { error: "Selecciona com a mínim una localitat abans de continuar." },
        { status: 400 }
      );
    }

    if (seatIds.length > MAX_SEATS_PER_LOCK) {
      return NextResponse.json(
        { error: `Màxim ${MAX_SEATS_PER_LOCK} localitats per reserva online.` },
        { status: 400 }
      );
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + SEAT_LOCK_DURATION_SECONDS * 1000);

    const result = await withSqliteRetry(() =>
      prisma.$transaction(
        async (tx) => {
          const session = await tx.session.findUnique({
            where: { id: sessionId },
            select: { id: true, isActive: true, startsAt: true },
          });

          if (!session) {
            throw new LockConflictError("La sessió no existeix.", 404);
          }

          if (!session.isActive) {
            throw new LockConflictError("La sessió ja no està activa.", 409);
          }

          if (session.startsAt <= now) {
            throw new LockConflictError(
              "Aquesta sessió ja ha començat i no admet noves reserves.",
              409
            );
          }

          // 1. Limpiar bloqueos caducados en esta sesión
          await purgeExpiredLocks(tx, sessionId);

          // 2. Verificar que existan las butacas solicitadas
          const seats = await tx.seat.findMany({
            where: { id: { in: seatIds } },
            select: { id: true, code: true },
          });
          if (seats.length !== seatIds.length) {
            throw new LockConflictError(
              "Alguna localitat seleccionada no és vàlida.",
              400
            );
          }

          // 3. Verificar que ninguna esté ya vendida en una reserva confirmada
          const alreadyBooked = await tx.bookingItem.findMany({
            where: {
              sessionId,
              seatId: { in: seatIds },
              booking: { status: BookingStatus.CONFIRMED },
            },
            include: { seat: { select: { code: true } } },
          });

          if (alreadyBooked.length > 0) {
            const codes = alreadyBooked
              .map((b) => b.seat?.code ?? b.label)
              .join(", ");
            throw new LockConflictError(
              `Les localitats ${codes} acaben de ser venudes. Tria'n d'altres disponibles.`,
              409
            );
          }

          // 4. Verificar que ninguna esté bloqueada por otro usuario activo
          const conflictingLocks = await tx.seatLock.findMany({
            where: {
              sessionId,
              seatId: { in: seatIds },
              lockToken: { not: lockToken },
              expiresAt: { gt: now },
            },
            include: { seat: { select: { code: true } } },
          });

          if (conflictingLocks.length > 0) {
            const codes = conflictingLocks.map((l) => l.seat.code).join(", ");
            throw new LockConflictError(
              `Les localitats ${codes} estan temporalment bloquejades per un altre espectador.`,
              409
            );
          }

          // 5. Liberar cualquier bloqueo previo de este mismo usuario que ya no esté en su selección
          await tx.seatLock.deleteMany({
            where: {
              sessionId,
              lockToken,
            },
          });

          // 6. Crear los bloqueos de 5 minutos de forma atómica
          await tx.seatLock.createMany({
            data: seatIds.map((seatId) => ({
              sessionId,
              seatId,
              lockToken,
              expiresAt,
            })),
          });

          return {
            lockedSeatIds: seatIds,
            lockedCodes: seats.map((s) => s.code),
            expiresAt: expiresAt.toISOString(),
            durationSeconds: SEAT_LOCK_DURATION_SECONDS,
          };
        },
        { maxWait: 10000, timeout: 10000 }
      )
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof LockConflictError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "Les localitats seleccionades estan temporalment bloquejades per un altre espectador.",
        },
        { status: 409 }
      );
    }
    console.error("POST /api/locks error:", error);
    return NextResponse.json(
      { error: "No s'han pogut bloquejar les localitats. Torna-ho a provar." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const sessionId =
      String(body.sessionId ?? request.nextUrl.searchParams.get("sessionId") ?? "").trim();
    const lockToken =
      String(body.lockToken ?? request.nextUrl.searchParams.get("lockToken") ?? "").trim();

    if (!lockToken) {
      return NextResponse.json({ error: "Falta lockToken." }, { status: 400 });
    }

    const deleted = await prisma.seatLock.deleteMany({
      where: {
        lockToken,
        ...(sessionId ? { sessionId } : {}),
      },
    });

    return NextResponse.json({ released: deleted.count });
  } catch (error) {
    console.error("DELETE /api/locks error:", error);
    return NextResponse.json(
      { error: "No s'ha pogut alliberar el bloqueig." },
      { status: 500 }
    );
  }
}
