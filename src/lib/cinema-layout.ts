export type SeatBlock = "LEFT" | "RIGHT";
export type SeatZone =
  | "LEFT_MAIN"
  | "LEFT_REAR"
  | "RIGHT_FRONT"
  | "RIGHT_PMR_AISLE"
  | "RIGHT_REAR";
export type SeatCategory = "STANDARD" | "PMR";

export interface AuditoriumBlockSpec {
  zone: SeatZone;
  block: SeatBlock;
  label: string;
  rowCount: number;
  seatsPerRow: number;
  startRowIndex: number;
  startGridRow: number;
  startGridCol: number;
  startSeatNumber: number;
  seatType: SeatCategory;
}

export interface AuditoriumSeatDefinition {
  code: string;
  rowLabel: string;
  rowIndex: number;
  seatNumber: number;
  block: SeatBlock;
  zone: SeatZone;
  gridRow: number;
  gridCol: number;
  type: SeatCategory;
  isAisleAdjacent: boolean;
  sortOrder: number;
}

/**
 * Capacidad real según el plano arquitectónico de sala única:
 * - Bloque Izquierdo Principal: 19 filas × 7 = 133 butacas
 * - Bloque Izquierdo Trasero:    2 filas × 4 =   8 butacas (pegado a pared izquierda)
 * - Bloque Derecho Superior:    11 filas × 7 =  77 butacas
 * - Bloque Derecho Inferior:     5 filas × 7 =  35 butacas
 * Subtotal butacas fijas = 253
 * + 4 espacios PMR (silla de ruedas) en el pasillo transversal del bloque derecho (fila 12)
 * Total localidades reservables = 257
 */
export const STANDARD_SEAT_COUNT = 253;
export const PMR_SEAT_COUNT = 4;
export const CINEMA_CAPACITY = STANDARD_SEAT_COUNT + PMR_SEAT_COUNT;
export const SEAT_LOCK_DURATION_SECONDS = 300; // 5 minutos

export const AUDITORIUM_GRID = {
  totalCols: 15,
  totalRows: 22,
  centralAisleCol: 8,
  rightTransverseAisleGridRow: 12,
  leftRearAisleGridRow: 20,
  bathroomArea: {
    startGridRow: 18,
    endGridRow: 22,
    startGridCol: 9,
    endGridCol: 15,
    label: "Baño",
  },
} as const;

export const AUDITORIUM_BLOCKS: readonly AuditoriumBlockSpec[] = [
  {
    zone: "LEFT_MAIN",
    block: "LEFT",
    label: "Bloque Izquierdo",
    rowCount: 19,
    seatsPerRow: 7,
    startRowIndex: 1,
    startGridRow: 1,
    startGridCol: 1,
    startSeatNumber: 1,
    seatType: "STANDARD",
  },
  {
    zone: "LEFT_REAR",
    block: "LEFT",
    label: "Bloque Izquierdo Trasero",
    rowCount: 2,
    seatsPerRow: 4,
    startRowIndex: 20,
    startGridRow: 21,
    startGridCol: 1,
    startSeatNumber: 1,
    seatType: "STANDARD",
  },
  {
    zone: "RIGHT_FRONT",
    block: "RIGHT",
    label: "Bloque Derecho Superior",
    rowCount: 11,
    seatsPerRow: 7,
    startRowIndex: 1,
    startGridRow: 1,
    startGridCol: 9,
    startSeatNumber: 8,
    seatType: "STANDARD",
  },
  {
    zone: "RIGHT_PMR_AISLE",
    block: "RIGHT",
    label: "Pasillo Accesible PMR (Derecha)",
    rowCount: 1,
    seatsPerRow: 4,
    startRowIndex: 12,
    startGridRow: 12,
    startGridCol: 9,
    startSeatNumber: 1,
    seatType: "PMR",
  },
  {
    zone: "RIGHT_REAR",
    block: "RIGHT",
    label: "Bloque Derecho Inferior",
    rowCount: 5,
    seatsPerRow: 7,
    startRowIndex: 13,
    startGridRow: 13,
    startGridCol: 9,
    startSeatNumber: 8,
    seatType: "STANDARD",
  },
] as const;

export function generateAuditoriumSeats(): AuditoriumSeatDefinition[] {
  const seats: AuditoriumSeatDefinition[] = [];

  for (const spec of AUDITORIUM_BLOCKS) {
    for (let r = 0; r < spec.rowCount; r++) {
      const rowIndex = spec.startRowIndex + r;
      const gridRow = spec.startGridRow + r;
      const isPmrAisle = spec.zone === "RIGHT_PMR_AISLE";
      const rowLabel = isPmrAisle ? "PMR" : `F${rowIndex}`;

      for (let c = 0; c < spec.seatsPerRow; c++) {
        const seatNumber = spec.startSeatNumber + c;
        const gridCol = spec.startGridCol + c;
        const code = isPmrAisle ? `PMR-${seatNumber}` : `${rowLabel}-${seatNumber}`;

        const isAisleAdjacent =
          (spec.zone === "LEFT_MAIN" && c === spec.seatsPerRow - 1) ||
          (spec.block === "RIGHT" && c === 0);

        seats.push({
          code,
          rowLabel,
          rowIndex,
          seatNumber,
          block: spec.block,
          zone: spec.zone,
          gridRow,
          gridCol,
          type: spec.seatType,
          isAisleAdjacent,
          sortOrder: 0,
        });
      }
    }
  }

  seats.sort((a, b) =>
    a.gridRow !== b.gridRow ? a.gridRow - b.gridRow : a.gridCol - b.gridCol
  );

  seats.forEach((seat, idx) => {
    seat.sortOrder = idx + 1;
  });

  if (seats.length !== CINEMA_CAPACITY) {
    throw new Error(
      `Invalid auditorium seat count: expected ${CINEMA_CAPACITY}, got ${seats.length}`
    );
  }

  return seats;
}
