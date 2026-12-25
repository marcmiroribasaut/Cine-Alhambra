import {
  BillboardClient,
  type BillboardMovieCard,
  type BillboardSettings,
} from "@/components/BillboardClient";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import {
  formatWeekRangeLabel,
  getCinemaWeekBounds,
} from "@/lib/cinema-weeks";
import { purgeExpiredLocks } from "@/lib/cinema-service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function buildMovieCardsForWindow(
  movies: Array<{
    id: string;
    title: string;
    slug: string;
    originalTitle: string | null;
    synopsis: string;
    durationMinutes: number;
    genre: string;
    rating: string;
    director: string;
    cast: string;
    posterUrl: string;
    sessions: Array<{
      id: string;
      startsAt: Date;
      tariffType: "GENERAL" | "SPECTATOR_DAY" | "SPECIAL";
      priceCents: number;
    }>;
  }>,
  windowStart: Date,
  windowEnd: Date
): BillboardMovieCard[] {
  const dayFmt = new Intl.DateTimeFormat("ca-ES", {
    weekday: "short",
    day: "numeric",
  });

  const cards: BillboardMovieCard[] = [];

  for (const movie of movies) {
    const windowSessions = movie.sessions.filter(
      (s) => s.startsAt >= windowStart && s.startsAt < windowEnd
    );
    if (windowSessions.length === 0) continue;

    const uniqueDays = Array.from(
      new Set(windowSessions.map((s) => dayFmt.format(s.startsAt)))
    );
    const minPriceCents = Math.min(
      ...windowSessions.map((s) => s.priceCents)
    );

    cards.push({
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
      sessionCount: windowSessions.length,
      dayLabels: uniqueDays,
      minPriceCents,
      hasSpectatorDay: windowSessions.some(
        (s) => s.tariffType === "SPECTATOR_DAY"
      ),
      hasSpecial: windowSessions.some((s) => s.tariffType === "SPECIAL"),
    });
  }

  return cards;
}

export default async function HomePage() {
  await purgeExpiredLocks(prisma);
  const now = new Date();
  const { thisWeekStart, thisWeekEnd, nextWeekStart, nextWeekEnd } =
    getCinemaWeekBounds(now);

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
            startsAt: { lt: nextWeekEnd },
          },
          select: {
            id: true,
            startsAt: true,
            tariffType: true,
            priceCents: true,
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

  const thisWeekMovies = buildMovieCardsForWindow(
    movies,
    thisWeekStart,
    thisWeekEnd
  );
  const nextWeekMovies = buildMovieCardsForWindow(
    movies,
    nextWeekStart,
    nextWeekEnd
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#0c0908]">
      <Navbar cinemaName={settings.cinemaName} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <BillboardClient
          thisWeekMovies={thisWeekMovies}
          nextWeekMovies={nextWeekMovies}
          thisWeekRangeLabel={formatWeekRangeLabel(thisWeekStart, thisWeekEnd)}
          nextWeekRangeLabel={formatWeekRangeLabel(nextWeekStart, nextWeekEnd)}
          settings={settings}
        />
      </main>
      <Footer />
    </div>
  );
}
