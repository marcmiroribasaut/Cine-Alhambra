"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Film,
  Heart,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";
import { formatCentsEUR, TARIFF_LABELS, type TariffKind } from "@/lib/pricing";

export interface BillboardSessionItem {
  id: string;
  startsAt: string;
  endsAt: string;
  tariffType: TariffKind;
  priceCents: number;
  sessionKind: "REGULAR" | "EXTRAORDINARY" | "MATINEE" | "LATE_NIGHT";
  format: string;
  notes: string | null;
  availableSeats: number;
  totalSeats: number;
}

export interface BillboardMovie {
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
  sessions: BillboardSessionItem[];
}

export interface BillboardSettings {
  cinemaName: string;
  cinemaLocation: string;
  generalPriceCents: number;
  spectatorDayPriceCents: number;
  specialPriceCents: number;
}

interface BillboardClientProps {
  movies: BillboardMovie[];
  settings: BillboardSettings;
}

const SESSION_KIND_BADGE: Record<
  BillboardSessionItem["sessionKind"],
  { label: string; className: string } | null
> = {
  REGULAR: null,
  EXTRAORDINARY: {
    label: "Extraordinaria",
    className: "border-purple-400/40 bg-purple-500/20 text-purple-200",
  },
  MATINEE: {
    label: "Matinal",
    className: "border-sky-400/40 bg-sky-500/20 text-sky-200",
  },
  LATE_NIGHT: {
    label: "Sesión Golfa",
    className: "border-rose-400/40 bg-rose-500/20 text-rose-200",
  },
};

function getDayKey(isoDate: string): string {
  const d = new Date(isoDate);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDayLabel(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const date = new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

function formatTime(isoDate: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoDate));
}

export function BillboardClient({ movies, settings }: BillboardClientProps) {
  const allDays = useMemo(() => {
    const map = new Map<
      string,
      { dayKey: string; isSpectatorDay: boolean; hasExtraordinary: boolean }
    >();

    for (const movie of movies) {
      for (const session of movie.sessions) {
        const dayKey = getDayKey(session.startsAt);
        const current = map.get(dayKey) ?? {
          dayKey,
          isSpectatorDay: false,
          hasExtraordinary: false,
        };
        if (session.tariffType === "SPECTATOR_DAY") {
          current.isSpectatorDay = true;
        }
        if (session.sessionKind === "EXTRAORDINARY") {
          current.hasExtraordinary = true;
        }
        map.set(dayKey, current);
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.dayKey.localeCompare(b.dayKey)
    );
  }, [movies]);

  const [selectedDay, setSelectedDay] = useState<string>("ALL");

  const filteredMovies = useMemo(() => {
    return movies
      .map((movie) => ({
        ...movie,
        sessions:
          selectedDay === "ALL"
            ? movie.sessions
            : movie.sessions.filter((s) => getDayKey(s.startsAt) === selectedDay),
      }))
      .filter((movie) => movie.sessions.length > 0);
  }, [movies, selectedDay]);

  const featuredMovie = movies[0] ?? null;

  return (
    <div className="space-y-10">
      {/* Portada con foto real de la sala del Cine Alhambra */}
      <section className="relative overflow-hidden rounded-3xl border border-orange-500/30 shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
        <img
          src="/images/alhambra-sala.jpg"
          alt="Sala histórica del Cine Alhambra en La Garriga"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Degradado cálido oscuro + naranja para legibilidad sin tapar el telón rojo y los apliques */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0c0908]/95 via-[#0c0908]/80 to-[#291005]/65" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0c0908] via-transparent to-black/30" />

        <div className="relative flex flex-col justify-between gap-8 p-6 sm:p-10 lg:flex-row lg:items-end lg:py-14">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/50 bg-[#ff4d00]/20 px-3.5 py-1 text-xs font-semibold text-orange-200 backdrop-blur-sm">
              <Heart className="h-3.5 w-3.5 text-orange-400" />
              {settings.cinemaName} · {settings.cinemaLocation} — Des de 1913
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-sm sm:text-4xl lg:text-5xl">
              Tu cine familiar de toda la vida, ahora con reserva online
            </h1>

            <p className="text-sm leading-relaxed text-stone-200 sm:text-base">
              Descubre los estrenos y ciclos de esta semana en{" "}
              {settings.cinemaLocation}, elige tus butacas directamente sobre el
              plano de la sala y acompáñalo con palomitas recién hechas.
            </p>

            {featuredMovie?.sessions[0] && (
              <div className="pt-1">
                <Link
                  href={`/sesiones/${featuredMovie.sessions[0].id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#ff4d00] px-5 py-3 text-sm font-bold text-white shadow-[0_6px_24px_rgba(255,77,0,0.45)] transition-all hover:bg-orange-500"
                >
                  <Ticket className="h-4 w-4" />
                  Siguiente sesión: {featuredMovie.title} (
                  {formatTime(featuredMovie.sessions[0].startsAt)})
                </Link>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-auto">
            <div className="rounded-2xl border border-orange-500/30 bg-[#0c0908]/85 p-3.5 backdrop-blur-md sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-orange-300">
                General
              </p>
              <p className="mt-1 text-lg font-bold text-white sm:text-xl">
                {formatCentsEUR(settings.generalPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-400">Vie – Dom</p>
            </div>
            <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/70 p-3.5 backdrop-blur-md sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-300">
                Espectador
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-200 sm:text-xl">
                {formatCentsEUR(settings.spectatorDayPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-200/75">Lunes</p>
            </div>
            <div className="rounded-2xl border border-amber-400/35 bg-amber-950/60 p-3.5 backdrop-blur-md sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-amber-300">
                Especial
              </p>
              <p className="mt-1 text-lg font-bold text-amber-200 sm:text-xl">
                {formatCentsEUR(settings.specialPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-200/75">Eventos</p>
            </div>
          </div>
        </div>
      </section>

      {/* Filtro por días */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-lg font-bold text-white">
            <Calendar className="h-5 w-5 text-[#ff4d00]" />
            <h2>Cartelera de la Semana</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedDay("ALL")}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                selectedDay === "ALL"
                  ? "bg-[#ff4d00] text-white shadow-sm"
                  : "border border-stone-800 bg-[#16100d] text-stone-300 hover:border-orange-500/40 hover:text-white"
              }`}
            >
              Todos los días
            </button>
            {allDays.map((day) => (
              <button
                key={day.dayKey}
                type="button"
                onClick={() => setSelectedDay(day.dayKey)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition-colors ${
                  selectedDay === day.dayKey
                    ? "bg-[#ff4d00] text-white shadow-sm"
                    : "border border-stone-800 bg-[#16100d] text-stone-300 hover:border-orange-500/40 hover:text-white"
                }`}
              >
                <span>{formatDayLabel(day.dayKey)}</span>
                {day.isSpectatorDay && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      selectedDay === day.dayKey
                        ? "bg-black/25 text-white"
                        : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {formatCentsEUR(settings.spectatorDayPriceCents)}
                  </span>
                )}
                {day.hasExtraordinary && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      selectedDay === day.dayKey
                        ? "bg-black/25 text-white"
                        : "bg-purple-500/25 text-purple-200"
                    }`}
                  >
                    Esp.
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Lista de películas y sesiones */}
        {filteredMovies.length === 0 ? (
          <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-12 text-center">
            <Film className="mx-auto h-10 w-10 text-orange-500/50" />
            <p className="mt-3 text-sm text-stone-400">
              No hay sesiones programadas para la fecha seleccionada.
            </p>
          </div>
        ) : (
          <div className="grid gap-6">
            {filteredMovies.map((movie) => (
              <article
                key={movie.id}
                className="overflow-hidden rounded-2xl border border-stone-800/90 bg-gradient-to-br from-[#16100d] to-[#110c0a] transition-all hover:border-orange-500/50"
              >
                <div className="flex flex-col md:flex-row">
                  {/* Póster */}
                  <div className="relative aspect-[2/3] w-full shrink-0 overflow-hidden bg-stone-950 md:w-52">
                    <img
                      src={movie.posterUrl}
                      alt={`Póster de ${movie.title}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-lg bg-[#ff4d00] px-2.5 py-0.5 font-mono text-xs font-bold text-white shadow">
                      {movie.rating}
                    </span>
                  </div>

                  {/* Información y pases */}
                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
                        <span className="rounded-lg border border-orange-500/25 bg-orange-500/10 px-2.5 py-0.5 font-medium text-orange-200">
                          {movie.genre}
                        </span>
                        <span className="inline-flex items-center gap-1 text-stone-300">
                          <Clock className="h-3.5 w-3.5 text-[#ff4d00]" />
                          {movie.durationMinutes} min
                        </span>
                        <span>· Dir. {movie.director}</span>
                      </div>

                      <h3 className="mt-2.5 text-2xl font-bold tracking-tight text-white">
                        {movie.title}
                      </h3>
                      {movie.originalTitle && (
                        <p className="text-xs italic text-stone-400">
                          {movie.originalTitle}
                        </p>
                      )}

                      <p className="mt-3 text-sm leading-relaxed text-stone-200">
                        {movie.synopsis}
                      </p>
                      <p className="mt-2 text-xs text-stone-400">
                        <span className="font-medium text-stone-300">Reparto:</span>{" "}
                        {movie.cast}
                      </p>
                    </div>

                    {/* Sesiones disponibles */}
                    <div className="mt-6 border-t border-stone-800 pt-4">
                      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-orange-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        Elige horario y selecciona tus butacas
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {movie.sessions.map((session) => {
                          const kindBadge =
                            SESSION_KIND_BADGE[session.sessionKind];
                          const isSpectatorDay =
                            session.tariffType === "SPECTATOR_DAY";
                          const isSpecialTariff =
                            session.tariffType === "SPECIAL";

                          return (
                            <Link
                              key={session.id}
                              href={`/sesiones/${session.id}`}
                              className="group flex flex-col justify-between rounded-xl border border-stone-800 bg-[#0c0908]/90 p-3.5 transition-all hover:border-[#ff4d00] hover:bg-[#1e130d]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[11px] font-medium capitalize text-stone-400">
                                    {formatDayLabel(getDayKey(session.startsAt))}
                                  </span>
                                  <div className="mt-0.5 flex items-baseline gap-2">
                                    <span className="font-mono text-lg font-bold text-white group-hover:text-orange-300">
                                      {formatTime(session.startsAt)}
                                    </span>
                                    <span className="text-[11px] text-stone-400">
                                      {session.format}
                                    </span>
                                  </div>
                                </div>

                                <span
                                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                                    isSpectatorDay
                                      ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                                      : isSpecialTariff
                                        ? "bg-purple-500/20 text-purple-200 ring-1 ring-purple-400/40"
                                        : "bg-orange-500/20 text-orange-200 ring-1 ring-orange-500/40"
                                  }`}
                                >
                                  {formatCentsEUR(session.priceCents)}
                                </span>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/80 pt-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={
                                      isSpectatorDay
                                        ? "font-semibold text-emerald-300"
                                        : isSpecialTariff
                                          ? "font-semibold text-purple-300"
                                          : "text-stone-300"
                                    }
                                  >
                                    {TARIFF_LABELS[session.tariffType]}
                                  </span>
                                  {kindBadge && (
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[10px] ${kindBadge.className}`}
                                    >
                                      {kindBadge.label}
                                    </span>
                                  )}
                                </div>

                                <span className="inline-flex items-center gap-1 text-stone-300">
                                  <Users className="h-3 w-3 text-[#ff4d00]" />
                                  {session.availableSeats} libres
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
