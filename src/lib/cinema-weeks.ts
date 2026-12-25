/**
 * En un cinema de cartellera setmanal, la setmana cinematogràfica va de divendres a dijous:
 * - Setmana actual ("Aquesta setmana"): des del divendres més recent (00:00) fins al següent divendres (00:00)
 * - Setmana següent ("Setmana vinent"): els 7 dies posteriors
 */
export function getCinemaWeekBounds(reference: Date = new Date()): {
  thisWeekStart: Date;
  thisWeekEnd: Date;
  nextWeekStart: Date;
  nextWeekEnd: Date;
} {
  const start = new Date(reference);
  start.setHours(0, 0, 0, 0);
  const day = start.getDay(); // 0=Dg, 1=Dl, 2=Dm, 3=Dc, 4=Dj, 5=Dv, 6=Ds
  const daysSinceFriday = (day + 2) % 7;
  start.setDate(start.getDate() - daysSinceFriday);

  const thisWeekEnd = new Date(start);
  thisWeekEnd.setDate(thisWeekEnd.getDate() + 7);

  const nextWeekStart = new Date(thisWeekEnd);
  const nextWeekEnd = new Date(nextWeekStart);
  nextWeekEnd.setDate(nextWeekEnd.getDate() + 7);

  return {
    thisWeekStart: start,
    thisWeekEnd,
    nextWeekStart,
    nextWeekEnd,
  };
}

export function formatWeekRangeLabel(start: Date, endExclusive: Date): string {
  const endInclusive = new Date(endExclusive.getTime() - 1);
  const fmt = new Intl.DateTimeFormat("ca-ES", {
    day: "numeric",
    month: "short",
  });
  return `${fmt.format(start)} – ${fmt.format(endInclusive)}`;
}
