import { useLiveQuery } from "dexie-react-hooks";
import { addDays } from "@/lib/dates";
import { db, localDate } from "../db";
import { useProfile } from "./hooks";

export interface Reminder { id: string; text: string; to: string }

/** Lembretes derivados dos dados reais do usuário (nada fictício). */
export function useReminders(): Reminder[] {
  const profile = useProfile(); const today = localDate();
  return useLiveQuery(async () => {
    if (!profile) return [] as Reminder[];
    const out: Reminder[] = [];
    const hour = new Date().getHours();
    const water = (await db.water.where("date").equals(today).toArray()).reduce((a, w) => a + w.ml, 0);
    if (water < profile.waterGoalMl) out.push({ id: "water", text: `Faltam ${(profile.waterGoalMl - water).toLocaleString("pt-BR")} ml para a meta de água de hoje.`, to: "/water" });
    if (hour >= 11 && (await db.entries.where("date").equals(today).count()) === 0) out.push({ id: "food", text: "Você ainda não registrou nenhuma refeição hoje.", to: "/diary/add" });
    const lastW = (await db.measurements.orderBy("date").toArray()).filter((m) => m.weightKg != null).at(-1);
    if (!lastW || lastW.date <= addDays(today, -7)) out.push({ id: "weight", text: lastW ? `Seu último peso foi registrado em ${new Date(`${lastW.date}T12:00:00`).toLocaleDateString("pt-BR")}.` : "Registre seu peso para acompanhar a evolução.", to: "/body" });
    return out;
  }, [profile?.waterGoalMl, today]) ?? [];
}

/** Data local (AAAA-MM-DD) de um instante ISO — evita o deslocamento do UTC à noite. */
export const isoToLocalDate = (iso: string) => localDate(new Date(iso));
