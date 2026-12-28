"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calendar, Clock, Film, Sparkles } from "lucide-react";
import { formatCentsEUR } from "@/lib/pricing";

export interface BillboardMovieCard {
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
  sessionCount: number;
  dayLabels: string[];
  minPriceCents: number;
  hasSpectatorDay: boolean;
  hasSpecial: boolean;
}

export interface BillboardSettings {
  cinemaName: string;
  cinemaLocation: string;
  generalPriceCents: number;
  spectatorDayPriceCents: number;
  specialPriceCents: number;
}

interface BillboardClientProps {
  thisWeekMovies: BillboardMovieCard[];
  nextWeekMovies: BillboardMovieCard[];
  thisWeekRangeLabel: string;
  nextWeekRangeLabel: string;
  settings: BillboardSettings;
}

export function BillboardClient({
  thisWeekMovies,
  nextWeekMovies,
  thisWeekRangeLabel,
  nextWeekRangeLabel,
  settings,
}: BillboardClientProps) {
  const [activeWeek, setActiveWeek] = useState<"actual" | "vinent">(
    thisWeekMovies.length > 0 ? "actual" : nextWeekMovies.length > 0 ? "vinent" : "actual"
  );

  const visibleMovies =
    activeWeek === "actual" ? thisWeekMovies : nextWeekMovies;

  return (
    <div className="space-y-10">
      {/* Portada amb foto real de la sala del Cine Alhambra */}
      <section className="relative overflow-hidden rounded-3xl border border-orange-500/30 shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
        <Image
          src="/images/alhambra-sala.jpg"
          alt="Sala històrica del Cine Alhambra a La Garriga"
          fill
          priority
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0c0908]/95 via-[#0c0908]/75 to-[#291005]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0c0908] via-transparent to-black/30" />

        <div className="relative flex flex-col justify-between gap-8 p-6 sm:p-10 lg:flex-row lg:items-end lg:py-16">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-orange-300">
              {settings.cinemaName} · {settings.cinemaLocation}
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-sm sm:text-4xl lg:text-5xl">
              Cine Alhambra és més que cinema, és{" "}
              <span className="text-[#ff4d00]">CULTURA</span>
            </h1>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-auto">
            <div className="rounded-2xl border border-orange-500/30 bg-[#0c0908]/85 p-3.5 backdrop-blur-md sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-orange-300">
                General
              </p>
              <p className="mt-1 text-lg font-bold text-white sm:text-xl">
                {formatCentsEUR(settings.generalPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-400">Dv – Dg</p>
            </div>
            <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/70 p-3.5 backdrop-blur-md sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-300">
                Espectador
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-200 sm:text-xl">
                {formatCentsEUR(settings.spectatorDayPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-200/75">Dilluns</p>
            </div>
            <div className="rounded-2xl border border-amber-400/35 bg-amber-950/60 p-3.5 backdrop-blur-md sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-amber-300">
                Especial
              </p>
              <p className="mt-1 text-lg font-bold text-amber-200 sm:text-xl">
                {formatCentsEUR(settings.specialPriceCents)}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-200/75">Esdeveniments</p>
            </div>
          </div>
        </div>
      </section>

      {/* Selector de setmana: Aquesta setmana / Setmana vinent (si n'hi ha) */}
      <section className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xl font-bold text-white">
              <Calendar className="h-5 w-5 text-[#ff4d00]" />
              <h2>
                {activeWeek === "actual"
                  ? "Cartellera d'aquesta setmana"
                  : "Cartellera de la setmana vinent"}
              </h2>
            </div>
            <p className="mt-1 text-xs capitalize text-stone-400">
              {activeWeek === "actual"
                ? thisWeekRangeLabel
                : nextWeekRangeLabel}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveWeek("actual")}
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
                activeWeek === "actual"
                  ? "bg-[#ff4d00] text-white shadow-[0_4px_16px_rgba(255,77,0,0.35)]"
                  : "border border-stone-800 bg-[#16100d] text-stone-300 hover:border-orange-500/40 hover:text-white"
              }`}
            >
              Aquesta setmana
            </button>

            {nextWeekMovies.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveWeek("vinent")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
                  activeWeek === "vinent"
                    ? "bg-[#ff4d00] text-white shadow-[0_4px_16px_rgba(255,77,0,0.35)]"
                    : "border border-stone-800 bg-[#16100d] text-stone-300 hover:border-orange-500/40 hover:text-white"
                }`}
              >
                <span>Setmana vinent</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    activeWeek === "vinent"
                      ? "bg-black/25 text-white"
                      : "bg-orange-500/20 text-orange-300"
                  }`}
                >
                  {nextWeekMovies.length}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Targetes de pel·lícules netes (en entrar-hi s'escullen dia i hora) */}
        {visibleMovies.length === 0 ? (
          <div className="rounded-2xl border border-stone-800 bg-[#16100d] p-12 text-center">
            <Film className="mx-auto h-10 w-10 text-orange-500/50" />
            <p className="mt-3 text-sm text-stone-400">
              Encara no hi ha sessions publicades per a aquesta setmana.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {visibleMovies.map((movie) => (
              <article
                key={movie.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-stone-800/90 bg-gradient-to-br from-[#16100d] to-[#110c0a] transition-all hover:border-orange-500/60 sm:flex-row"
              >
                {/* Pòster */}
                <Link
                  href={`/pelicules/${movie.slug}?setmana=${activeWeek}`}
                  className="relative aspect-[2/3] w-full shrink-0 overflow-hidden bg-stone-950 sm:w-44"
                >
                  <Image
                    src={movie.posterUrl}
                    alt={`Pòster de ${movie.title}`}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 rounded-lg bg-[#ff4d00] px-2.5 py-0.5 font-mono text-xs font-bold text-white shadow">
                    {movie.rating}
                  </span>
                </Link>

                {/* Fitxa resum + accés a horaris */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
                      <span className="rounded-lg border border-orange-500/25 bg-orange-500/10 px-2 py-0.5 font-medium text-orange-200">
                        {movie.genre}
                      </span>
                      <span className="inline-flex items-center gap-1 text-stone-300">
                        <Clock className="h-3.5 w-3.5 text-[#ff4d00]" />
                        {movie.durationMinutes} min
                      </span>
                    </div>

                    <Link
                      href={`/pelicules/${movie.slug}?setmana=${activeWeek}`}
                    >
                      <h3 className="mt-2.5 text-xl font-bold tracking-tight text-white transition-colors group-hover:text-orange-300">
                        {movie.title}
                      </h3>
                    </Link>

                    <p className="mt-0.5 text-xs text-stone-400">
                      Dir. {movie.director}
                    </p>

                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-stone-300">
                      {movie.synopsis}
                    </p>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-stone-800/80 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-stone-400">
                        Dies:{" "}
                        <strong className="capitalize text-stone-200">
                          {movie.dayLabels.join(" · ")}
                        </strong>
                      </span>
                      <span className="font-mono font-semibold text-orange-300">
                        Des de {formatCentsEUR(movie.minPriceCents)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {movie.hasSpectatorDay && (
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Dia de l&apos;Espectador
                          </span>
                        )}
                        {movie.hasSpecial && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold text-purple-200">
                            <Sparkles className="h-2.5 w-2.5" />
                            Sessió Especial
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/pelicules/${movie.slug}?setmana=${activeWeek}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#ff4d00] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-orange-500"
                      >
                        Veure horaris i reservar
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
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
