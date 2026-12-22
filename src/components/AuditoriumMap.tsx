"use client";

import { Accessibility, DoorOpen, Lock } from "lucide-react";
import { AUDITORIUM_GRID } from "@/lib/cinema-layout";
import type { SeatMapItem } from "@/lib/cinema-service";

interface AuditoriumMapProps {
  seats: SeatMapItem[];
  selectedSeatIds: string[];
  onToggleSeat: (seat: SeatMapItem) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function AuditoriumMap({
  seats,
  selectedSeatIds,
  onToggleSeat,
  disabled = false,
  compact = false,
}: AuditoriumMapProps) {
  const selectedSet = new Set(selectedSeatIds);

  const cellSizeClass = compact
    ? "h-6 w-6 text-[9px] rounded"
    : "h-7 w-7 sm:h-8 sm:w-8 text-[10px] rounded-md";

  return (
    <div className="space-y-5">
      {/* Leyenda */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 text-xs text-zinc-300">
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-zinc-600 bg-zinc-800" />
          Disponible
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-sky-400/70 bg-sky-950 text-sky-300">
            <Accessibility className="h-2.5 w-2.5" />
          </span>
          PMR (Pasillo derecho)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-4 rounded bg-amber-500 ring-2 ring-amber-300/40" />
          Seleccionada
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-orange-500/60 bg-orange-950/70 text-orange-300">
            <Lock className="h-2.5 w-2.5" />
          </span>
          Bloqueada (5 min)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-zinc-800 bg-zinc-900/50 opacity-50" />
          Ocupada
        </span>
      </div>

      {/* Plano real 2D con scroll horizontal en móvil */}
      <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-[#0d0d12] p-4 sm:p-6">
        <div className="mx-auto min-w-[640px] max-w-[760px]">
          {/* Pantalla */}
          <div className="mb-7 flex flex-col items-center">
            <div className="h-2 w-full rounded-full bg-gradient-to-r from-amber-500/20 via-amber-400 to-amber-500/20 shadow-[0_6px_28px_rgba(245,158,11,0.45)]" />
            <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-amber-300/80">
              Pantalla
            </span>
          </div>

          {/* Cuadrícula 15 columnas × 22 filas + etiquetas de fila */}
          <div
            className="grid items-center gap-1.5"
            style={{
              gridTemplateColumns:
                "28px repeat(7, minmax(0, 1fr)) 28px repeat(7, minmax(0, 1fr))",
              gridTemplateRows: `repeat(${AUDITORIUM_GRID.totalRows}, auto)`,
            }}
          >
            {/* Etiquetas de fila izquierda (F1..F19 y F20..F21) */}
            {Array.from({ length: 19 }, (_, idx) => (
              <div
                key={`label-left-${idx + 1}`}
                style={{ gridColumn: 1, gridRow: idx + 1 }}
                className="text-right pr-1 font-mono text-[10px] text-zinc-500"
              >
                F{idx + 1}
              </div>
            ))}
            <div
              style={{ gridColumn: 1, gridRow: 21 }}
              className="text-right pr-1 font-mono text-[10px] text-zinc-500"
            >
              F20
            </div>
            <div
              style={{ gridColumn: 1, gridRow: 22 }}
              className="text-right pr-1 font-mono text-[10px] text-zinc-500"
            >
              F21
            </div>

            {/* Pasillo central vertical */}
            <div
              style={{
                gridColumn: 9,
                gridRow: `1 / span ${AUDITORIUM_GRID.totalRows}`,
              }}
              className="flex h-full items-center justify-center"
            >
              <span className="select-none text-[10px] font-medium uppercase tracking-[0.3em] text-zinc-600 [writing-mode:vertical-rl]">
                Pasillo Central
              </span>
            </div>

            {/* Etiqueta Pasillo PMR (derecha, gridRow 12, cols 13..15) */}
            <div
              style={{
                gridColumn: "14 / span 3",
                gridRow: AUDITORIUM_GRID.rightTransverseAisleGridRow,
              }}
              className="flex h-full items-center justify-center rounded-md border border-dashed border-sky-500/30 bg-sky-950/20 px-2 py-1 text-center text-[10px] font-medium text-sky-300/80"
            >
              Pasillo PMR
            </div>

            {/* Pasillo trasero izquierdo (gridRow 20) */}
            <div
              style={{
                gridColumn: "2 / span 7",
                gridRow: AUDITORIUM_GRID.leftRearAisleGridRow,
              }}
              className="flex h-5 items-center justify-center"
            >
              <div className="h-px w-full border-t border-dashed border-zinc-800" />
            </div>

            {/* Zona Baño (debajo del bloque derecho inferior) */}
            <div
              style={{
                gridColumn: "10 / span 7",
                gridRow: "18 / span 5",
              }}
              className="flex h-full min-h-[120px] flex-col items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 text-center"
            >
              <span className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                Baño
              </span>
              <span className="mt-1 text-[10px] text-zinc-600">
                Zona aseos
              </span>
            </div>

            {/* 257 Localidades reales */}
            {seats.map((seat) => {
              // gridCol 1..7 -> CSS col 2..8 ; gridCol 9..15 -> CSS col 10..16 (dejando col 1 para etiquetas)
              const cssCol =
                seat.gridCol <= 7 ? seat.gridCol + 1 : seat.gridCol + 1;
              const isSelected = selectedSet.has(seat.id);
              const isOccupied = seat.status === "OCCUPIED";
              const isLockedOther = seat.status === "LOCKED";
              const isLockedMe = seat.status === "LOCKED_BY_ME";
              const isUnavailable = isOccupied || isLockedOther;
              const isPmr = seat.type === "PMR";

              let styleClass =
                "border-zinc-700 bg-zinc-800/90 text-zinc-300 hover:border-amber-400 hover:bg-zinc-700 hover:text-white";

              if (isPmr) {
                styleClass =
                  "border-sky-400/70 bg-sky-950/80 text-sky-200 hover:border-sky-300 hover:bg-sky-900";
              }

              if (isSelected || isLockedMe) {
                styleClass =
                  "border-amber-300 bg-amber-500 text-zinc-950 font-bold shadow-[0_0_12px_rgba(245,158,11,0.45)]";
              } else if (isLockedOther) {
                styleClass =
                  "border-orange-500/50 bg-orange-950/60 text-orange-300 cursor-not-allowed";
              } else if (isOccupied) {
                styleClass =
                  "border-zinc-800/60 bg-zinc-900/40 text-zinc-600 cursor-not-allowed opacity-50";
              }

              return (
                <button
                  key={seat.id}
                  type="button"
                  disabled={disabled || isUnavailable}
                  onClick={() => onToggleSeat(seat)}
                  style={{
                    gridColumn: cssCol,
                    gridRow: seat.gridRow,
                  }}
                  title={
                    isPmr
                      ? `${seat.code} · Espacio PMR (Pasillo derecho)`
                      : `${seat.code} · Fila ${seat.rowIndex}, Butaca ${seat.seatNumber}`
                  }
                  aria-label={`${seat.code} (${
                    isOccupied
                      ? "Ocupada"
                      : isLockedOther
                        ? "Bloqueada"
                        : isSelected || isLockedMe
                          ? "Seleccionada"
                          : "Disponible"
                  })`}
                  className={`mx-auto flex items-center justify-center border font-mono transition-all ${cellSizeClass} ${styleClass}`}
                >
                  {isLockedOther ? (
                    <Lock className="h-3 w-3" />
                  ) : isPmr ? (
                    <Accessibility className="h-3.5 w-3.5" />
                  ) : isOccupied ? (
                    "×"
                  ) : (
                    seat.seatNumber
                  )}
                </button>
              );
            })}
          </div>

          {/* Entrada principal trasera */}
          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 py-2.5 text-xs font-medium uppercase tracking-[0.25em] text-zinc-400">
            <DoorOpen className="h-4 w-4 text-amber-400" />
            Entrada Principal de Sala (Acceso Trasero)
          </div>
        </div>
      </div>
    </div>
  );
}
