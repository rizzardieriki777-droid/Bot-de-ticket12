import { z } from "zod";

/** Número opcional vindo de <input>: "" → undefined, aceita vírgula decimal. */
export const optNum = (min: number, max: number, msg: string) =>
  z.preprocess(
    (v) => {
      if (v == null) return undefined;
      const s = String(v).trim().replace(",", ".");
      return s === "" ? undefined : Number(s);
    },
    z.number({ error: msg }).min(min, msg).max(max, msg).optional(),
  );

export const reqNum = (min: number, max: number, msg: string) =>
  z.preprocess((v) => (v == null || String(v).trim() === "" ? NaN : Number(String(v).trim().replace(",", "."))), z.number({ error: msg }).min(min, msg).max(max, msg));

export function validTimeZone(tz: unknown): string {
  try {
    if (typeof tz === "string" && tz) { new Intl.DateTimeFormat("en", { timeZone: tz }); return tz; }
  } catch { /* cai no padrão */ }
  return "America/Sao_Paulo";
}
