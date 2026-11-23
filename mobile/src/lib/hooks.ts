import { useLiveQuery } from "dexie-react-hooks";
import { db, localDate } from "../db";

/** undefined = carregando · null = sem perfil */
export const useProfile = () => useLiveQuery(async () => (await db.profile.get(1)) ?? null, []);
export const useToday = () => localDate();
export const useEntries = (date: string) => useLiveQuery(() => db.entries.where("date").equals(date).sortBy("createdAt"), [date]);
export const useWaterTotal = (date: string) => useLiveQuery(async () => (await db.water.where("date").equals(date).toArray()).reduce((a, w) => a + w.ml, 0), [date]);
