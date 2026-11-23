import { db, localDate, type Entry } from "../db";
import { nutrientsOf, type Food } from "@/modules/foods/types";
import { scaleNutrients, sumMacros } from "@/modules/nutrition/portions";
import type { MealSlot, Macros, NutritionGoals } from "@/modules/nutrition/types";
import type { Recipe } from "@/modules/recipes/types";

export const entryMacros = (e: Entry): Macros => ({ kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fiber: e.fiber });
export const consumed = (entries: Entry[]) => sumMacros(entries.filter((e) => e.status === "consumed").map(entryMacros));

export async function addFoodEntry(food: Food, grams: number, meal: MealSlot, status: "consumed" | "planned" = "consumed", date = localDate()) {
  const { macros, missing } = scaleNutrients(nutrientsOf(food), grams);
  await db.entries.add({ date, meal, status, foodId: food.id, name: food.brand ? `${food.name} — ${food.brand}` : food.name, grams, ...macros, isEstimate: missing.length > 0, createdAt: Date.now() });
}

export async function addRecipeEntry(r: Recipe, servings: number, meal: MealSlot, date = localDate()) {
  const k = servings, r1 = (n: number) => Math.round(n * 10) / 10;
  await db.entries.add({ date, meal, status: "consumed", recipeId: r.slug, name: r.title, servings: k, kcal: Math.round(r.kcal_serving * k), protein: r1(r.protein_g * k), carbs: r1(r.carbs_g * k), fat: r1(r.fat_g * k), fiber: r1(r.fiber_g * k), isEstimate: false, createdAt: Date.now() });
}

export const goalsOf = (p: { goals: NutritionGoals | { kcal: number; protein: number; carbs: number; fat: number; source: "estimated" | "manual" | "professional" } | null } | undefined) => p?.goals ?? null;

export async function currentWeight(): Promise<number | null> {
  const all = await db.measurements.orderBy("date").reverse().toArray();
  const w = all.find((m) => m.weightKg != null)?.weightKg;
  if (w != null) return w;
  return (await db.profile.get(1))?.startWeightKg ?? null;
}

export async function exportAll(): Promise<string> {
  const [profile, measurements, entries, water, activities, favMeals, favRecipes, ai] = await Promise.all([db.profile.toArray(), db.measurements.toArray(), db.entries.toArray(), db.water.toArray(), db.activities.toArray(), db.favMeals.toArray(), db.favRecipes.toArray(), db.ai.toArray()]);
  const customFoods = await db.foods.where("source").equals("user").toArray();
  const p = profile.map((x) => ({ ...x, geminiKey: "" }));
  return JSON.stringify({ app: "zennvy", version: 1, exportedAt: new Date().toISOString(), profile: p, measurements, entries, water, activities, favMeals, favRecipes, customFoods, ai }, null, 2);
}

export async function importAll(json: string) {
  const d = JSON.parse(json);
  if (d.app !== "zennvy") throw new Error("Arquivo não é um backup do ZENNVY.");
  await db.transaction("rw", [db.profile, db.measurements, db.entries, db.water, db.activities, db.favMeals, db.favRecipes, db.ai, db.foods], async () => {
    await Promise.all([db.profile.clear(), db.measurements.clear(), db.entries.clear(), db.water.clear(), db.activities.clear(), db.favMeals.clear(), db.favRecipes.clear(), db.ai.clear()]);
    const prev = (await db.profile.get(1))?.geminiKey ?? "";
    if (d.profile?.length) await db.profile.bulkPut(d.profile.map((p: object) => ({ ...p, geminiKey: prev })));
    await db.measurements.bulkPut(d.measurements ?? []); await db.entries.bulkPut(d.entries ?? []); await db.water.bulkPut(d.water ?? []);
    await db.activities.bulkPut(d.activities ?? []); await db.favMeals.bulkPut(d.favMeals ?? []); await db.favRecipes.bulkPut(d.favRecipes ?? []);
    await db.ai.bulkPut(d.ai ?? []); await db.foods.bulkPut(d.customFoods ?? []);
  });
}

export async function wipeAll() { await db.delete(); window.location.reload(); }
