"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { optNum, reqNum } from "@/lib/form";
import { nutrientsOf, type Food } from "@/modules/foods/types";
import { scaleNutrients, scaleServings } from "./portions";

export interface DiaryState { ok?: boolean; error?: string }

const MEALS = z.enum(["breakfast", "morning_snack", "lunch", "afternoon_snack", "dinner", "supper"]);
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function ctx() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}
const refresh = () => { revalidatePath("/diary"); revalidatePath("/dashboard"); };

/** Calcula os macros NO SERVIDOR a partir do catálogo — o cliente nunca informa valores nutricionais. */
export async function addFoodEntry(input: { foodId: string; grams: number; meal: string; date: string; status?: "planned" | "consumed" }): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  const p = z.object({ foodId: z.string().uuid(), grams: z.number().positive().max(5000), meal: MEALS, date: DATE, status: z.enum(["planned", "consumed"]).default("consumed") }).safeParse(input);
  if (!p.success) return { error: "Quantidade ou refeição inválida (máx. 5000 g)." };
  const { data: food } = await supabase.from("foods").select("*").eq("id", p.data.foodId).maybeSingle();
  if (!food) return { error: "Alimento não encontrado." };
  const f = food as Food;
  const { macros, missing } = scaleNutrients(nutrientsOf(f), p.data.grams);
  const { error } = await supabase.from("food_entries").insert({
    user_id: user.id, logged_on: p.data.date, meal: p.data.meal, status: p.data.status, food_id: f.id,
    name: f.brand ? `${f.name} — ${f.brand}` : f.name, grams: p.data.grams,
    kcal: macros.kcal, protein_g: macros.protein, carbs_g: macros.carbs, fat_g: macros.fat, fiber_g: macros.fiber, is_estimate: missing.length > 0,
  });
  if (error) return { error: "Não foi possível registrar." };
  refresh();
  return { ok: true };
}

export async function addRecipeEntry(input: { recipeId: string; servings: number; meal: string; date: string; status?: "planned" | "consumed" }): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  const p = z.object({ recipeId: z.string().uuid(), servings: z.number().positive().max(50), meal: MEALS, date: DATE, status: z.enum(["planned", "consumed"]).default("consumed") }).safeParse(input);
  if (!p.success) return { error: "Dados inválidos." };
  const { data: r } = await supabase.from("recipes").select("id,title,kcal_serving,protein_g,carbs_g,fat_g,fiber_g").eq("id", p.data.recipeId).maybeSingle();
  if (!r) return { error: "Receita não encontrada." };
  const k = p.data.servings;
  const { error } = await supabase.from("food_entries").insert({
    user_id: user.id, logged_on: p.data.date, meal: p.data.meal, status: p.data.status, recipe_id: r.id, name: r.title, servings: k,
    kcal: Math.round(Number(r.kcal_serving) * k), protein_g: Math.round(Number(r.protein_g) * k * 10) / 10, carbs_g: Math.round(Number(r.carbs_g) * k * 10) / 10,
    fat_g: Math.round(Number(r.fat_g) * k * 10) / 10, fiber_g: Math.round(Number(r.fiber_g) * k * 10) / 10,
  });
  if (error) return { error: "Não foi possível registrar." };
  refresh();
  return { ok: true };
}

const customSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome.").max(300), meal: MEALS, date: DATE, status: z.enum(["planned", "consumed"]).default("consumed"),
  kcal: reqNum(0, 5000, "Calorias entre 0 e 5000."), protein: optNum(0, 500, "Proteína inválida."), carbs: optNum(0, 1000, "Carboidratos inválidos."), fat: optNum(0, 500, "Gorduras inválidas."),
});
/** Lançamento rápido com valores informados pelo usuário (identificado como tal). */
export async function addCustomEntry(_: DiaryState, form: FormData): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  const p = customSchema.safeParse(Object.fromEntries(form.entries()));
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { error } = await supabase.from("food_entries").insert({
    user_id: user.id, logged_on: p.data.date, meal: p.data.meal, status: p.data.status, name: p.data.name,
    kcal: p.data.kcal, protein_g: p.data.protein ?? 0, carbs_g: p.data.carbs ?? 0, fat_g: p.data.fat ?? 0, is_estimate: true,
  });
  if (error) return { error: "Não foi possível registrar." };
  refresh();
  return { ok: true };
}

export async function removeEntry(id: string): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  await supabase.from("food_entries").delete().eq("id", z.string().uuid().parse(id));
  refresh();
  return { ok: true };
}

export async function setEntryStatus(id: string, status: "planned" | "consumed"): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  await supabase.from("food_entries").update({ status }).eq("id", z.string().uuid().parse(id));
  refresh();
  return { ok: true };
}

/** Atualiza gramas recalculando macros no servidor a partir do alimento de origem. */
export async function updateEntryGrams(id: string, grams: number): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  const g = z.number().positive().max(5000).safeParse(grams);
  if (!g.success) return { error: "Quantidade inválida." };
  const { data: e } = await supabase.from("food_entries").select("id,food_id,recipe_id,grams,servings,kcal,protein_g,carbs_g,fat_g,fiber_g").eq("id", id).maybeSingle();
  if (!e) return { error: "Registro não encontrado." };
  if (e.food_id) {
    const { data: food } = await supabase.from("foods").select("*").eq("id", e.food_id).maybeSingle();
    if (food) {
      const { macros } = scaleNutrients(nutrientsOf(food as Food), g.data);
      await supabase.from("food_entries").update({ grams: g.data, kcal: macros.kcal, protein_g: macros.protein, carbs_g: macros.carbs, fat_g: macros.fat, fiber_g: macros.fiber }).eq("id", id);
    }
  } else if (e.grams) {
    // sem alimento de origem: escala proporcionalmente
    const f = (v: number) => Math.round(scaleServings(Number(v), Number(e.grams), g.data) * 10) / 10;
    await supabase.from("food_entries").update({ grams: g.data, kcal: Math.round(f(e.kcal)), protein_g: f(e.protein_g), carbs_g: f(e.carbs_g), fat_g: f(e.fat_g), fiber_g: f(e.fiber_g) }).eq("id", id);
  }
  refresh();
  return { ok: true };
}

/** Refeições favoritas: salva os itens de uma refeição do dia e permite relançar depois. */
export async function saveFavoriteMeal(name: string, entryIds: string[]): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  const n = z.string().trim().min(1).max(120).safeParse(name);
  if (!n.success || !entryIds.length) return { error: "Informe um nome e selecione itens." };
  const { data: rows } = await supabase.from("food_entries").select("food_id,recipe_id,name,grams,servings,kcal,protein_g,carbs_g,fat_g,fiber_g").in("id", entryIds);
  if (!rows?.length) return { error: "Itens não encontrados." };
  const { error } = await supabase.from("favorite_meals").insert({ user_id: user.id, name: n.data, items: rows });
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/diary");
  return { ok: true };
}

export async function addFavoriteMeal(favoriteId: string, meal: string, date: string): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  const m = MEALS.safeParse(meal); const d = DATE.safeParse(date);
  if (!m.success || !d.success) return { error: "Dados inválidos." };
  const { data: fav } = await supabase.from("favorite_meals").select("items").eq("id", favoriteId).maybeSingle();
  const items = (fav?.items ?? []) as Record<string, unknown>[];
  if (!items.length) return { error: "Refeição favorita vazia." };
  const { error } = await supabase.from("food_entries").insert(items.map((i) => ({ ...i, user_id: user.id, logged_on: d.data, meal: m.data, status: "consumed" })));
  if (error) return { error: "Não foi possível adicionar." };
  refresh();
  return { ok: true };
}

export async function removeFavoriteMeal(id: string): Promise<DiaryState> {
  const { supabase, user } = await ctx();
  if (!user) return { error: "Sessão expirada." };
  await supabase.from("favorite_meals").delete().eq("id", z.string().uuid().parse(id));
  revalidatePath("/diary");
  return { ok: true };
}
