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
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-xl border border-stone-800 bg-[#16100d] px-4 py-3 text-xs text-stone-200">
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-stone-600 bg-stone-800" />
          Disponible
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-sky-400/70 bg-sky-950 text-sky-300">
            <Accessibility className="h-2.5 w-2.5" />
          </span>
          PMR (Pasillo derecho)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-4 rounded bg-[#ff4d00] ring-2 ring-orange-300/40" />
          Seleccionada
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-amber-500/60 bg-amber-950/70 text-amber-300">
            <Lock className="h-2.5 w-2.5" />
          </span>
          Bloqueada (5 min)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-4 rounded border border-stone-800 bg-stone-900/50 opacity-45" />
          Ocupada
        </span>
      </div>

      {/* Plano real 2D con scroll horizontal en móvil */}
      <div className="overflow-x-auto rounded-2xl border border-orange-500/20 bg-[#110c0a] p-4 sm:p-6">
        <div className="mx-auto min-w-[640px] max-w-[760px]">
          {/* Pantalla */}
          <div className="mb-7 flex flex-col items-center">
            <div className="h-2 w-full rounded-full bg-gradient-to-r from-[#ff4d00]/20 via-[#ff4d00] to-[#ff4d00]/20 shadow-[0_6px_28px_rgba(255,77,0,0.5)]" />
            <span className="mt-2 text-[11px] font-bold uppercase tracking-[0.35em] text-orange-300">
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
            {Array.from({ length: 19 }, (_, idx) => (
              <div
                key={`label-left-${idx + 1}`}
                style={{ gridColumn: 1, gridRow: idx + 1 }}
                className="pr-1 text-right font-mono text-[10px] text-stone-500"
              >
                F{idx + 1}
              </div>
            ))}
            <div
              style={{ gridColumn: 1, gridRow: 21 }}
              className="pr-1 text-right font-mono text-[10px] text-stone-500"
            >
              F20
            </div>
            <div
              style={{ gridColumn: 1, gridRow: 22 }}
              className="pr-1 text-right font-mono text-[10px] text-stone-500"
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
              <span className="select-none text-[10px] font-medium uppercase tracking-[0.3em] text-stone-600 [writing-mode:vertical-rl]">
                Pasillo Central
              </span>
            </div>

            {/* Etiqueta Pasillo PMR */}
            <div
              style={{
                gridColumn: "14 / span 3",
                gridRow: AUDITORIUM_GRID.rightTransverseAisleGridRow,
              }}
              className="flex h-full items-center justify-center rounded-md border border-dashed border-sky-500/35 bg-sky-950/25 px-2 py-1 text-center text-[10px] font-medium text-sky-300"
            >
              Pasillo PMR
            </div>

            {/* Pasillo trasero izquierdo */}
            <div
              style={{
                gridColumn: "2 / span 7",
                gridRow: AUDITORIUM_GRID.leftRearAisleGridRow,
              }}
              className="flex h-5 items-center justify-center"
            >
              <div className="h-px w-full border-t border-dashed border-stone-800" />
            </div>

            {/* Zona Baño */}
            <div
              style={{
                gridColumn: "10 / span 7",
                gridRow: "18 / span 5",
              }}
              className="flex h-full min-h-[120px] flex-col items-center justify-center rounded-xl border border-stone-800 bg-stone-900/40 p-3 text-center"
            >
              <span className="text-xs font-semibold uppercase tracking-widest text-stone-500">
                Baño
              </span>
              <span className="mt-1 text-[10px] text-stone-600">
                Zona aseos
              </span>
            </div>

            {seats.map((seat) => {
              const cssCol = seat.gridCol + 1;
              const isSelected = selectedSet.has(seat.id);
              const isOccupied = seat.status === "OCCUPIED";
              const isLockedOther = seat.status === "LOCKED";
              const isLockedMe = seat.status === "LOCKED_BY_ME";
              const isUnavailable = isOccupied || isLockedOther;
              const isPmr = seat.type === "PMR";

              let styleClass =
                "border-stone-700 bg-stone-800/90 text-stone-200 hover:border-[#ff4d00] hover:bg-orange-950/60 hover:text-white";

              if (isPmr) {
                styleClass =
                  "border-sky-400/70 bg-sky-950/80 text-sky-200 hover:border-sky-300 hover:bg-sky-900";
              }

              if (isSelected || isLockedMe) {
                styleClass =
                  "border-orange-300 bg-[#ff4d00] text-white font-bold shadow-[0_0_14px_rgba(255,77,0,0.55)]";
              } else if (isLockedOther) {
                styleClass =
                  "border-amber-500/50 bg-amber-950/60 text-amber-300 cursor-not-allowed";
              } else if (isOccupied) {
                styleClass =
                  "border-stone-800/60 bg-stone-900/40 text-stone-600 cursor-not-allowed opacity-45";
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
          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-orange-500/20 bg-stone-900/60 py-2.5 text-xs font-medium uppercase tracking-[0.25em] text-stone-300">
            <DoorOpen className="h-4 w-4 text-[#ff4d00]" />
            Entrada Principal de Sala
          </div>
        </div>
      </div>
    </div>
  );
}
