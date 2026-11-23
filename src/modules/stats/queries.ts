import type { SupabaseClient } from "@supabase/supabase-js";
import { dateRange } from "@/lib/dates";
import { sumMacros } from "@/modules/nutrition/portions";
import type { Macros } from "@/modules/nutrition/types";

export interface FoodEntryRow {
  id: string; logged_on: string; meal: string; status: "planned" | "consumed";
  food_id: string | null; recipe_id: string | null; name: string;
  grams: number | null; servings: number | null;
  kcal: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number;
  is_estimate: boolean; photo_path: string | null;
}

export const entryMacros = (e: Pick<FoodEntryRow, "kcal" | "protein_g" | "carbs_g" | "fat_g" | "fiber_g">): Macros => ({
  kcal: Number(e.kcal), protein: Number(e.protein_g), carbs: Number(e.carbs_g), fat: Number(e.fat_g), fiber: Number(e.fiber_g),
});

export async function getEntriesForDay(supabase: SupabaseClient, userId: string, date: string): Promise<FoodEntryRow[]> {
  const { data } = await supabase.from("food_entries").select("*").eq("user_id", userId).eq("logged_on", date).order("created_at");
  return (data as FoodEntryRow[] | null) ?? [];
}

export function consumedMacros(entries: FoodEntryRow[]): Macros {
  return sumMacros(entries.filter((e) => e.status === "consumed").map(entryMacros));
}

export async function getWaterForDay(supabase: SupabaseClient, userId: string, date: string): Promise<number> {
  const { data } = await supabase.from("water_logs").select("amount_ml").eq("user_id", userId).eq("logged_on", date);
  return ((data as { amount_ml: number }[] | null) ?? []).reduce((a, r) => a + r.amount_ml, 0);
}

export interface DailyPoint { date: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; waterMl: number | null; distanceKm: number | null; burnedKcal: number | null }

/** Série diária real. Dias sem nenhum registro ficam `null` (não viram zero inventado). */
export async function getDailySeries(supabase: SupabaseClient, userId: string, endDate: string, days: number): Promise<DailyPoint[]> {
  const range = dateRange(endDate, days);
  const start = range[0]!;
  const [food, water, acts] = await Promise.all([
    supabase.from("food_entries").select("logged_on,kcal,protein_g,carbs_g,fat_g").eq("user_id", userId).eq("status", "consumed").gte("logged_on", start).lte("logged_on", endDate),
    supabase.from("water_logs").select("logged_on,amount_ml").eq("user_id", userId).gte("logged_on", start).lte("logged_on", endDate),
    supabase.from("activities").select("started_at,distance_m,kcal_estimated").eq("user_id", userId).gte("started_at", `${start}T00:00:00Z`).order("started_at"),
  ]);
  const by: Record<string, DailyPoint> = Object.fromEntries(range.map((d) => [d, { date: d, kcal: null, protein: null, carbs: null, fat: null, waterMl: null, distanceKm: null, burnedKcal: null }]));
  for (const r of (food.data ?? []) as { logged_on: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number }[]) {
    const p = by[r.logged_on]; if (!p) continue;
    p.kcal = (p.kcal ?? 0) + Number(r.kcal); p.protein = (p.protein ?? 0) + Number(r.protein_g);
    p.carbs = (p.carbs ?? 0) + Number(r.carbs_g); p.fat = (p.fat ?? 0) + Number(r.fat_g);
  }
  for (const r of (water.data ?? []) as { logged_on: string; amount_ml: number }[]) {
    const p = by[r.logged_on]; if (p) p.waterMl = (p.waterMl ?? 0) + r.amount_ml;
  }
  for (const r of (acts.data ?? []) as { started_at: string; distance_m: number; kcal_estimated: number | null }[]) {
    // data local aproximada pelo início da atividade (UTC); suficiente para agregação diária do histórico
    const p = by[r.started_at.slice(0, 10)]; if (!p) continue;
    p.distanceKm = (p.distanceKm ?? 0) + Number(r.distance_m) / 1000;
    if (r.kcal_estimated != null) p.burnedKcal = (p.burnedKcal ?? 0) + r.kcal_estimated;
  }
  return range.map((d) => by[d]!);
}
