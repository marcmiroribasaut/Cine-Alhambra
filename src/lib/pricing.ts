export type TariffKind = "GENERAL" | "SPECTATOR_DAY" | "SPECIAL";

export const DEFAULT_TARIFF_PRICES_CENTS: Record<TariffKind, number> = {
  GENERAL: 800, // 8,00 €
  SPECTATOR_DAY: 500, // 5,00 €
  SPECIAL: 1000, // 10,00 €
};

export const TARIFF_LABELS: Record<TariffKind, string> = {
  GENERAL: "Entrada General",
  SPECTATOR_DAY: "Día del Espectador",
  SPECIAL: "Sesión Especial",
};

export function formatCentsEUR(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

/**
 * Sugiere la tarifa por defecto según el día de la semana (0 = domingo, 1 = lunes...).
 * Por defecto los lunes se aplica "Día del Espectador"; el resto de días, "Entrada General".
 */
export function getDefaultTariffForDate(
  date: Date,
  prices: Record<TariffKind, number> = DEFAULT_TARIFF_PRICES_CENTS,
  spectatorDayOfWeek = 1
): {
  tariffType: TariffKind;
  priceCents: number;
} {
  const isSpectatorDay = date.getDay() === spectatorDayOfWeek;
  const tariffType: TariffKind = isSpectatorDay ? "SPECTATOR_DAY" : "GENERAL";
  return {
    tariffType,
    priceCents: prices[tariffType],
  };
}
