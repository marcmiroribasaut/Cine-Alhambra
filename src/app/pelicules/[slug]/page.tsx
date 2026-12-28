import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingStatus } from "@prisma/client";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { CINEMA_CAPACITY } from "@/lib/cinema-layout";
import { purgeExpiredLocks } from "@/lib/cinema-service";
import { getCinemaWeekBounds } from "@/lib/cinema-weeks";
import { formatCentsEUR, TARIFF_LABELS } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const SESSION_KIND_LABEL: Record<
  "REGULAR" | "EXTRAORDINARY" | "MATINEE" | "LATE_NIGHT",
  string | null
> = {
  REGULAR: null,
  EXTRAORDINARY: "Extraordinària",
  MATINEE: "Matinal",
  LATE_NIGHT: "Sessió Golfa",
};

export default async function MovieSchedulePage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ setmana?: string }>;
}) {
  const { slug } = await props.params;
  const { setmana } = await props.searchParams;

  await purgeExpiredLocks(prisma);
  const now = new Date();
  const { thisWeekStart, thisWeekEnd, nextWeekStart, nextWeekEnd } =
    getCinemaWeekBounds(now);

  const movie = await prisma.movie.findUnique({
    where: { slug },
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
  });

  if (!movie || !movie.isActive) {
    notFound();
  }

  const thisWeekSessions = movie.sessions.filter(
    (s) => s.startsAt >= thisWeekStart && s.startsAt < thisWeekEnd
  );
  const nextWeekSessions = movie.sessions.filter(
    (s) => s.startsAt >= nextWeekStart && s.startsAt < nextWeekEnd
  );
  const laterSessions = movie.sessions.filter(
    (s) => s.startsAt >= nextWeekEnd
  );

  const selectedWeek =
    setmana === "vinent" && nextWeekSessions.length > 0
      ? "vinent"
      : thisWeekSessions.length > 0
        ? "actual"
        : nextWeekSessions.length > 0
          ? "vinent"
          : "totes";

  const activeSessions =
    selectedWeek === "actual"
      ? thisWeekSessions
      : selectedWeek === "vinent"
        ? nextWeekSessions
        : movie.sessions;

  // Agrupem els horaris per dia
  const dayKeyFmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const dayHeaderFmt = new Intl.DateTimeFormat("ca-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const timeFmt = new Intl.DateTimeFormat("ca-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const groupedByDay = new Map<
    string,
    { label: string; sessions: typeof activeSessions }
  >();

  for (const s of activeSessions) {
    const key = dayKeyFmt(s.startsAt);
    const existing = groupedByDay.get(key) ?? {
      label: dayHeaderFmt.format(s.startsAt),
      sessions: [],
    };
    existing.sessions.push(s);
    groupedByDay.set(key, existing);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0c0908]">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-stone-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Tornar a la cartellera
        </Link>

        {/* Fitxa de la pel·lícula */}
        <section className="overflow-hidden rounded-3xl border border-orange-500/25 bg-gradient-to-br from-[#16100d] to-[#110c0a] p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row">
            <div className="relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-2xl border border-stone-800 bg-stone-950 md:w-60">
              <Image
                src={movie.posterUrl}
                alt={`Pòster de ${movie.title}`}
                fill
                className="object-cover"
              />
              <span className="absolute left-3 top-3 rounded-lg bg-[#ff4d00] px-2.5 py-0.5 font-mono text-xs font-bold text-white shadow">
                {movie.rating}
              </span>
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
                <span className="rounded-lg border border-orange-500/25 bg-orange-500/10 px-2.5 py-0.5 font-medium text-orange-200">
                  {movie.genre}
                </span>
                <span className="inline-flex items-center gap-1 text-stone-200">
                  <Clock className="h-3.5 w-3.5 text-[#ff4d00]" />
                  {movie.durationMinutes} min
                </span>
                <span>· Dir. {movie.director}</span>
              </div>

              <div>
                <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {movie.title}
                </h1>
                {movie.originalTitle && (
                  <p className="mt-1 text-sm italic text-stone-400">
                    {movie.originalTitle}
                  </p>
                )}
              </div>

              <p className="text-sm leading-relaxed text-stone-200 sm:text-base">
                {movie.synopsis}
              </p>

              <p className="text-xs text-stone-400 sm:text-sm">
                <span className="font-semibold text-stone-200">Repartiment:</span>{" "}
                {movie.cast}
              </p>
            </div>
          </div>
        </section>

        {/* Horaris per dies */}
        <section className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xl font-bold text-white">
              <Calendar className="h-5 w-5 text-[#ff4d00]" />
              <h2>Tria el dia i l&apos;hora de la sessió</h2>
            </div>

            {(thisWeekSessions.length > 0 || nextWeekSessions.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {thisWeekSessions.length > 0 && (
                  <Link
                    href={`/pelicules/${movie.slug}?setmana=actual`}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                      selectedWeek === "actual"
                        ? "bg-[#ff4d00] text-white"
                        : "border border-stone-800 bg-[#16100d] text-stone-300 hover:text-white"
                    }`}
                  >
                    Aquesta setmana
                  </Link>
                )}
                {nextWeekSessions.length > 0 && (
                  <Link
                    href={`/pelicules/${movie.slug}?setmana=vinent`}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                      selectedWeek === "vinent"
                        ? "bg-[#ff4d00] text-white"
                        : "border border-stone-800 bg-[#16100d] text-stone-300 hover:text-white"
                    }`}
                  >
                    Setmana vinent
                  </Link>
                )}
              </div>
            )}
          </div>

          {groupedByDay.size === 0 ? (
            <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-10 text-center text-sm text-stone-400">
              No hi ha sessions disponibles per a aquesta selecció.
            </div>
          ) : (
            <div className="space-y-4">
              {Array.from(groupedByDay.entries()).map(([dayKey, group]) => (
                <div
                  key={dayKey}
                  className="rounded-2xl border border-stone-800 bg-[#16100d] p-5"
                >
                  <h3 className="mb-3 text-base font-bold capitalize text-white">
                    {group.label}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {group.sessions.map((session) => {
                      const availableSeats = Math.max(
                        0,
                        CINEMA_CAPACITY -
                          session._count.bookingItems -
                          session._count.seatLocks
                      );
                      const kindLabel = SESSION_KIND_LABEL[session.sessionKind];
                      const isSpectatorDay =
                        session.tariffType === "SPECTATOR_DAY";
                      const isSpecial = session.tariffType === "SPECIAL";

                      return (
                        <Link
                          key={session.id}
                          href={`/sesiones/${session.id}`}
                          className="group flex flex-col justify-between rounded-xl border border-stone-800 bg-[#0c0908] p-4 transition-all hover:border-[#ff4d00] hover:bg-[#1e130d]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-baseline gap-2">
                                <span className="font-mono text-2xl font-bold text-white group-hover:text-orange-300">
                                  {timeFmt.format(session.startsAt)}
                                </span>
                                <span className="text-xs text-stone-400">
                                  {session.format}
                                </span>
                              </div>
                              {session.notes && (
                                <p className="mt-1 text-[11px] text-orange-300/90">
                                  {session.notes}
                                </p>
                              )}
                            </div>

                            <span
                              className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                                isSpectatorDay
                                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                                  : isSpecial
                                    ? "bg-purple-500/20 text-purple-200 ring-1 ring-purple-400/40"
                                    : "bg-orange-500/20 text-orange-200 ring-1 ring-orange-500/40"
                              }`}
                            >
                              {formatCentsEUR(session.priceCents)}
                            </span>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/80 pt-3 text-xs">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={
                                  isSpectatorDay
                                    ? "font-semibold text-emerald-300"
                                    : isSpecial
                                      ? "font-semibold text-purple-300"
                                      : "text-stone-300"
                                }
                              >
                                {TARIFF_LABELS[session.tariffType]}
                              </span>
                              {kindLabel && (
                                <span className="inline-flex items-center gap-1 rounded border border-stone-700 px-1.5 py-0.5 text-[10px] text-stone-300">
                                  <Sparkles className="h-2.5 w-2.5 text-orange-400" />
                                  {kindLabel}
                                </span>
                              )}
                            </div>

                            <span className="inline-flex items-center gap-1.5 font-medium text-orange-300">
                              <Users className="h-3.5 w-3.5" />
                              {availableSeats} lliures
                              <Ticket className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {laterSessions.length > 0 && selectedWeek !== "totes" && (
            <p className="text-xs text-stone-500">
              També hi ha {laterSessions.length} sessions programades més
              endavant.
            </p>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
