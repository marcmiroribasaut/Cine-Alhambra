"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Film,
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
    className: "border-purple-500/40 bg-purple-500/15 text-purple-200",
  },
  MATINEE: {
    label: "Matinal",
    className: "border-sky-500/40 bg-sky-500/15 text-sky-200",
  },
  LATE_NIGHT: {
    label: "Sesión Golfa",
    className: "border-rose-500/40 bg-rose-500/15 text-rose-200",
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
      {/* Hero cinematográfico */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800/80 bg-gradient-to-br from-zinc-900 via-[#121218] to-[#09090b] p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              {settings.cinemaName} ({settings.cinemaLocation}) · Cartelera oficial
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Tu cine en {settings.cinemaLocation}, ahora con reserva real de butacas
            </h1>
            <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
              Elige tu localidad exacta sobre el plano real de nuestra sala única
              (253 butacas + 4 espacios PMR), añade productos del ambigú y recibe
              tu entrada digital con código QR al instante.
            </p>
            {featuredMovie?.sessions[0] && (
              <div className="pt-1">
                <Link
                  href={`/sesiones/${featuredMovie.sessions[0].id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
                >
                  <Ticket className="h-4 w-4" />
                  Próximo pase: {featuredMovie.title} (
                  {formatTime(featuredMovie.sessions[0].startsAt)})
                </Link>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 lg:w-auto">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                General
              </p>
              <p className="mt-1 text-xl font-semibold text-white">
                {formatCentsEUR(settings.generalPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">Vie – Dom</p>
            </div>
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-4">
              <p className="text-[11px] uppercase tracking-wider text-emerald-400">
                Espectador
              </p>
              <p className="mt-1 text-xl font-semibold text-emerald-300">
                {formatCentsEUR(settings.spectatorDayPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-200/70">Lunes</p>
            </div>
            <div className="rounded-2xl border border-purple-500/20 bg-purple-950/20 p-4">
              <p className="text-[11px] uppercase tracking-wider text-purple-300">
                Especial
              </p>
              <p className="mt-1 text-xl font-semibold text-purple-200">
                {formatCentsEUR(settings.specialPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-purple-200/70">Eventos</p>
            </div>
          </div>
        </div>
      </section>

      {/* Filtro por días */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-lg font-semibold text-white">
            <Calendar className="h-5 w-5 text-amber-400" />
            <h2>Programación en Sala Única</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedDay("ALL")}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                selectedDay === "ALL"
                  ? "bg-amber-500 text-zinc-950"
                  : "border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
              }`}
            >
              Todos los pases
            </button>
            {allDays.map((day) => (
              <button
                key={day.dayKey}
                type="button"
                onClick={() => setSelectedDay(day.dayKey)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium capitalize transition-colors ${
                  selectedDay === day.dayKey
                    ? "bg-amber-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                <span>{formatDayLabel(day.dayKey)}</span>
                {day.isSpectatorDay && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      selectedDay === day.dayKey
                        ? "bg-zinc-950/20 text-zinc-950"
                        : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    5€
                  </span>
                )}
                {day.hasExtraordinary && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      selectedDay === day.dayKey
                        ? "bg-zinc-950/20 text-zinc-950"
                        : "bg-purple-500/20 text-purple-300"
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
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-12 text-center">
            <Film className="mx-auto h-10 w-10 text-zinc-600" />
            <p className="mt-3 text-sm text-zinc-400">
              No hay sesiones programadas para la fecha seleccionada.
            </p>
          </div>
        ) : (
          <div className="grid gap-6">
            {filteredMovies.map((movie) => (
              <article
                key={movie.id}
                className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#111115] transition-colors hover:border-zinc-700"
              >
                <div className="flex flex-col md:flex-row">
                  {/* Póster */}
                  <div className="relative aspect-[2/3] w-full shrink-0 overflow-hidden bg-zinc-900 md:w-52">
                    <img
                      src={movie.posterUrl}
                      alt={`Póster de ${movie.title}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-md border border-zinc-700/80 bg-zinc-950/85 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300 backdrop-blur-sm">
                      {movie.rating}
                    </span>
                  </div>

                  {/* Información y pases */}
                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 font-medium text-zinc-200">
                          {movie.genre}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-amber-400" />
                          {movie.durationMinutes} min
                        </span>
                        <span>· Dir. {movie.director}</span>
                      </div>

                      <h3 className="mt-2.5 text-2xl font-semibold tracking-tight text-white">
                        {movie.title}
                      </h3>
                      {movie.originalTitle && (
                        <p className="text-xs italic text-zinc-500">
                          Título original: {movie.originalTitle}
                        </p>
                      )}

                      <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                        {movie.synopsis}
                      </p>
                      <p className="mt-2 text-xs text-zinc-500">
                        Reparto: {movie.cast}
                      </p>
                    </div>

                    {/* Sesiones disponibles */}
                    <div className="mt-6 border-t border-zinc-800/80 pt-4">
                      <p className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Selecciona un pase para elegir tus butacas
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {movie.sessions.map((session) => {
                          const kindBadge = SESSION_KIND_BADGE[session.sessionKind];
                          const isSpectatorDay =
                            session.tariffType === "SPECTATOR_DAY";
                          const isSpecialTariff = session.tariffType === "SPECIAL";

                          return (
                            <Link
                              key={session.id}
                              href={`/sesiones/${session.id}`}
                              className="group flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 transition-all hover:border-amber-500/60 hover:bg-zinc-900"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[11px] font-medium capitalize text-zinc-400">
                                    {formatDayLabel(getDayKey(session.startsAt))}
                                  </span>
                                  <div className="mt-0.5 flex items-baseline gap-2">
                                    <span className="font-mono text-lg font-semibold text-white group-hover:text-amber-300">
                                      {formatTime(session.startsAt)}
                                    </span>
                                    <span className="text-[11px] text-zinc-400">
                                      {session.format}
                                    </span>
                                  </div>
                                </div>

                                <span
                                  className={`rounded-lg px-2 py-1 font-mono text-xs font-semibold ${
                                    isSpectatorDay
                                      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                                      : isSpecialTariff
                                        ? "bg-purple-500/15 text-purple-200 ring-1 ring-purple-500/30"
                                        : "bg-zinc-800 text-zinc-200"
                                  }`}
                                >
                                  {formatCentsEUR(session.priceCents)}
                                </span>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={
                                      isSpectatorDay
                                        ? "font-medium text-emerald-300"
                                        : isSpecialTariff
                                          ? "font-medium text-purple-300"
                                          : "text-zinc-400"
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

                                <span className="inline-flex items-center gap-1 text-zinc-400">
                                  <Users className="h-3 w-3 text-amber-400/80" />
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
