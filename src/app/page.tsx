import { BookingStatus } from "@prisma/client";
import {
  BillboardClient,
  type BillboardMovie,
  type BillboardSettings,
} from "@/components/BillboardClient";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { CINEMA_CAPACITY } from "@/lib/cinema-layout";
import { purgeExpiredLocks } from "@/lib/cinema-service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await purgeExpiredLocks(prisma);
  const now = new Date();

  const [settingsRow, movies] = await Promise.all([
    prisma.cinemaSettings.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        cinemaName: "Cine Alhambra",
        cinemaLocation: "La Garriga",
        generalPriceCents: 800,
        spectatorDayPriceCents: 500,
        specialPriceCents: 1000,
        spectatorDayOfWeek: 1,
      },
    }),
    prisma.movie.findMany({
      where: { isActive: true },
      include: {
        sessions: {
          where: {
            isActive: true,
            endsAt: { gt: now },
          },
          include: {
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
        },
      },
      orderBy: { releaseDate: "desc" },
    }),
  ]);

  const settings: BillboardSettings = {
    cinemaName: settingsRow.cinemaName,
    cinemaLocation: settingsRow.cinemaLocation,
    generalPriceCents: settingsRow.generalPriceCents,
    spectatorDayPriceCents: settingsRow.spectatorDayPriceCents,
    specialPriceCents: settingsRow.specialPriceCents,
  };

  const billboardMovies: BillboardMovie[] = movies.map((movie) => ({
    id: movie.id,
    title: movie.title,
    slug: movie.slug,
    originalTitle: movie.originalTitle,
    synopsis: movie.synopsis,
    durationMinutes: movie.durationMinutes,
    genre: movie.genre,
    rating: movie.rating,
    director: movie.director,
    cast: movie.cast,
    posterUrl: movie.posterUrl,
    sessions: movie.sessions.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      tariffType: s.tariffType,
      priceCents: s.priceCents,
      sessionKind: s.sessionKind,
      format: s.format,
      notes: s.notes,
      totalSeats: CINEMA_CAPACITY,
      availableSeats: Math.max(
        0,
        CINEMA_CAPACITY - s._count.bookingItems - s._count.seatLocks
      ),
    })),
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b]">
      <Navbar
        cinemaName={settings.cinemaName}
        cinemaLocation={settings.cinemaLocation}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <BillboardClient movies={billboardMovies} settings={settings} />
      </main>
      <Footer />
    </div>
  );
}
