export type TariffKind = "GENERAL" | "SPECTATOR_DAY" | "SPECIAL";

export const DEFAULT_TARIFF_PRICES_CENTS: Record<TariffKind, number> = {
  GENERAL: 800, // 8,00 €
  SPECTATOR_DAY: 500, // 5,00 €
  SPECIAL: 1000, // 10,00 €
};

export const TARIFF_LABELS: Record<TariffKind, string> = {
  GENERAL: "Entrada General",
  SPECTATOR_DAY: "Dia de l'Espectador",
  SPECIAL: "Sessió Especial",
};

export function formatCentsEUR(cents: number): string {
  return new Intl.NumberFormat("ca-ES", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

/**
 * Suggereix la tarifa per defecte segons el dia de la setmana (0 = diumenge, 1 = dilluns...).
 * Per defecte els dilluns s'aplica "Dia de l'Espectador"; la resta de dies, "Entrada General".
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
