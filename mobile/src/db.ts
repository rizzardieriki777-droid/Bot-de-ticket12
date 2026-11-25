import Dexie, { type Table } from "dexie";
import type { Food } from "@/modules/foods/types";
import type { Recipe } from "@/modules/recipes/types";
import type { ActivityType } from "@/modules/activity/types";
import type { ActivityRow } from "@/modules/activity/queries";
import type { ActivityLevel, Objective } from "@/modules/nutrition/energy";
import type { MealSlot, Sex } from "@/modules/nutrition/types";

export interface LocalProfile {
  id: 1;
  name: string; birthDate: string; sex: Sex; heightCm: number;
  startWeightKg: number; goalWeightKg: number | null;
  objective: Objective; activityLevel: ActivityLevel;
  goals: { kcal: number; protein: number; carbs: number; fat: number; source: "estimated" | "manual" | "professional" } | null;
  waterGoalMl: number;
  restrictions: string[]; personalGoals: string;
  followup: boolean; practices: boolean;
  usesTirzepatide: boolean; tirzepatideDose: string; otherMeds: string;
  consentAi: boolean; consentMedication: boolean;
  geminiKey: string; onboarded: boolean; createdAt: string;
}
export interface Measurement { id?: number; date: string; weightKg: number | null; waist?: number | null; abdomen?: number | null; hip?: number | null; chest?: number | null; arm?: number | null; thigh?: number | null; calf?: number | null; note?: string }
export interface Entry { id?: number; date: string; meal: MealSlot; status: "planned" | "consumed"; foodId?: string; recipeId?: string; name: string; grams?: number; servings?: number; kcal: number; protein: number; carbs: number; fat: number; fiber: number; isEstimate: boolean; createdAt: number }
export interface WaterLog { id?: number; date: string; ts: number; ml: number }
export interface ActivityLocal extends Omit<ActivityRow, "id"> { id?: number }
export interface FavMeal { id?: number; name: string; items: Omit<Entry, "id" | "date" | "meal" | "status" | "createdAt">[] }
export interface AiMsg { id?: number; role: "user" | "assistant"; content: string; ts: number }

class ZennvyDB extends Dexie {
  profile!: Table<LocalProfile, number>;
  measurements!: Table<Measurement, number>;
  foods!: Table<Food, string>;
  entries!: Table<Entry, number>;
  water!: Table<WaterLog, number>;
  activities!: Table<ActivityLocal, number>;
  favRecipes!: Table<{ recipeId: string }, string>;
  favMeals!: Table<FavMeal, number>;
  ai!: Table<AiMsg, number>;
  meta!: Table<{ key: string; value: string }, string>;
  constructor() {
    super("zennvy");
    this.version(1).stores({
      profile: "id", measurements: "++id,date", foods: "id,barcode,source,category", entries: "++id,date,meal",
      water: "++id,date", activities: "++id,startedAt,type", favRecipes: "recipeId", favMeals: "++id", ai: "++id,ts", meta: "key",
    });
    // v2: o índice v1 apontava para "startedAt", mas as atividades são gravadas com "started_at" —
    // por isso o histórico ficava vazio. Indexa o campo real (os dados existentes são preservados).
    this.version(2).stores({ activities: "++id,started_at,type" });
  }
}
export const db = new ZennvyDB();

export const TYPE_ACT: Record<ActivityType, string> = { run: "Corrida", walk: "Caminhada", treadmill: "Esteira" };

/** Carrega os dados-semente (catálogo Open Food Facts validado + receitas) na primeira execução. */
export async function seedIfNeeded() {
  const done = await db.meta.get("seed.v1");
  if (done) return;
  const foods = (await (await fetch("./seed/foods.json")).json()) as Food[];
  await db.foods.bulkPut(foods);
  await db.meta.put({ key: "seed.v1", value: String(foods.length) });
}

let recipesCache: Recipe[] | null = null;
export async function loadRecipes(): Promise<Recipe[]> {
  if (!recipesCache) recipesCache = (await (await fetch("./seed/recipes.json")).json()) as Recipe[];
  return recipesCache;
}

export const localDate = (d = new Date()) => d.toLocaleDateString("en-CA");
