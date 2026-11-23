/** Data local (YYYY-MM-DD) no fuso informado. Evita "virar o dia" em UTC. */
export function todayIn(timeZone = "America/Sao_Paulo", now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dateRange(endIso: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(endIso, -(days - 1 - i)));
}

export function shortDayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
}
