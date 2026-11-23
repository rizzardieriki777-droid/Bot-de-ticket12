import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizeQuery } from "@/modules/foods/queries";
import type { Recipe, RecipeCategory } from "./types";

export interface RecipeFilters {
  category?: RecipeCategory | null; subcategory?: string | null; q?: string; ingredient?: string;
  maxKcal?: number | null; minProtein?: number | null; maxMinutes?: number | null; favoritesOnly?: boolean;
}

export async function getFavoriteIds(supabase: SupabaseClient, userId: string): Promise<string[]> {
  const { data } = await supabase.from("recipe_favorites").select("recipe_id").eq("user_id", userId);
  return ((data ?? []) as { recipe_id: string }[]).map((r) => r.recipe_id);
}

export async function listRecipes(supabase: SupabaseClient, f: RecipeFilters, favIds: string[], limit = 60): Promise<Recipe[]> {
  let q = supabase.from("recipes").select("*").eq("validation_status", "validated");
  if (f.category) q = q.eq("category", f.category);
  if (f.subcategory) q = q.eq("subcategory", f.subcategory);
  const text = sanitizeQuery(f.q ?? ""); if (text) q = q.ilike("title", `%${text}%`);
  const ing = sanitizeQuery(f.ingredient ?? ""); if (ing) q = q.ilike("ingredient_names", `%${ing.toLowerCase()}%`);
  if (f.maxKcal) q = q.lte("kcal_serving", f.maxKcal);
  if (f.minProtein) q = q.gte("protein_g", f.minProtein);
  if (f.maxMinutes) q = q.lte("prep_minutes", f.maxMinutes);
  if (f.favoritesOnly) { if (!favIds.length) return []; q = q.in("id", favIds); }
  const { data } = await q.order("title").limit(limit);
  return (data as Recipe[] | null) ?? [];
}

export async function getRecipeBySlug(supabase: SupabaseClient, slug: string): Promise<Recipe | null> {
  const { data } = await supabase.from("recipes").select("*").eq("slug", slug).eq("validation_status", "validated").maybeSingle();
  return (data as Recipe | null) ?? null;
}

export async function countRecipes(supabase: SupabaseClient): Promise<number> {
  const { count } = await supabase.from("recipes").select("id", { count: "exact", head: true }).eq("validation_status", "validated");
  return count ?? 0;
}
