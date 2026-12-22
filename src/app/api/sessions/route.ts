import { NextRequest, NextResponse } from "next/server";
import { BookingStatus, SessionKind, TariffType } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-auth";
import { CINEMA_CAPACITY } from "@/lib/cinema-layout";
import { findOverlappingSession, purgeExpiredLocks } from "@/lib/cinema-service";
import { DEFAULT_TARIFF_PRICES_CENTS } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const includeAll = request.nextUrl.searchParams.get("all") === "true";
    await purgeExpiredLocks(prisma);

    const now = new Date();
    const sessions = await prisma.session.findMany({
      where: includeAll
        ? undefined
        : {
            isActive: true,
            endsAt: { gt: now },
          },
      include: {
        movie: true,
        _count: {
          select: {
            bookingItems: {
              where: {
                itemType: "TICKET",
                seatId: { not: null },
                booking: { status: BookingStatus.CONFIRMED },
              },
            },
            seatLocks: {
              where: { expiresAt: { gt: now } },
            },
          },
        },
      },
      orderBy: { startsAt: "asc" },
    });

    const payload = sessions.map((s) => {
      const occupiedCount = s._count.bookingItems;
      const lockedCount = s._count.seatLocks;
      const availableCount = Math.max(
        0,
        CINEMA_CAPACITY - occupiedCount - lockedCount
      );

      return {
        id: s.id,
        movieId: s.movieId,
        movie: s.movie,
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        tariffType: s.tariffType,
        priceCents: s.priceCents,
        sessionKind: s.sessionKind,
        format: s.format,
        isActive: s.isActive,
        notes: s.notes,
        occupancy: {
          totalCount: CINEMA_CAPACITY,
          occupiedCount,
          lockedCount,
          availableCount,
        },
      };
    });

    return NextResponse.json({ sessions: payload });
  } catch (error) {
    console.error("GET /api/sessions error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las sesiones." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  try {
    const body = await request.json();
    const movieId = String(body.movieId ?? "").trim();
    const startsAtRaw = String(body.startsAt ?? "").trim();
    const tariffType = (body.tariffType ?? "GENERAL") as TariffType;
    const sessionKind = (body.sessionKind ?? "REGULAR") as SessionKind;
    const format = String(body.format ?? "2D Castellano").trim();
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!movieId || !startsAtRaw) {
      return NextResponse.json(
        { error: "La película y la fecha/hora de inicio son obligatorias." },
        { status: 400 }
      );
    }

    if (
      tariffType !== "GENERAL" &&
      tariffType !== "SPECTATOR_DAY" &&
      tariffType !== "SPECIAL"
    ) {
      return NextResponse.json(
        { error: "Tipo de tarifa no válido." },
        { status: 400 }
      );
    }

    const startsAt = new Date(startsAtRaw);
    if (Number.isNaN(startsAt.getTime())) {
      return NextResponse.json(
        { error: "Fecha y hora de inicio no válidas." },
        { status: 400 }
      );
    }

    const movie = await prisma.movie.findUnique({ where: { id: movieId } });
    if (!movie) {
      return NextResponse.json(
        { error: "Película no encontrada." },
        { status: 404 }
      );
    }

    const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60_000);
    const overlap = await findOverlappingSession(startsAt, endsAt);
    if (overlap) {
      return NextResponse.json(
        {
          error: `Conflicto en la sala única: se solapa con "${overlap.movie.title}" (se requiere un margen de 15 min entre pases).`,
        },
        { status: 409 }
      );
    }

    const settings = await prisma.cinemaSettings.findUnique({
      where: { id: "default" },
    });
    const configuredDefault =
      tariffType === "GENERAL"
        ? (settings?.generalPriceCents ?? DEFAULT_TARIFF_PRICES_CENTS.GENERAL)
        : tariffType === "SPECTATOR_DAY"
          ? (settings?.spectatorDayPriceCents ??
            DEFAULT_TARIFF_PRICES_CENTS.SPECTATOR_DAY)
          : (settings?.specialPriceCents ?? DEFAULT_TARIFF_PRICES_CENTS.SPECIAL);

    const parsedPrice = Number(body.priceCents);
    const priceCents =
      Number.isInteger(parsedPrice) && parsedPrice > 0
        ? parsedPrice
        : configuredDefault;

    const session = await prisma.session.create({
      data: {
        movieId: movie.id,
        startsAt,
        endsAt,
        tariffType,
        priceCents,
        sessionKind,
        format: format || "2D Castellano",
        notes,
        isActive: true,
      },
      include: { movie: true },
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error("POST /api/sessions error:", error);
    return NextResponse.json(
      { error: "Error al programar la sesión." },
      { status: 500 }
    );
  }
}
