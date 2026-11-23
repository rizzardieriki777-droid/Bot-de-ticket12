import type { SupabaseClient } from "@supabase/supabase-js";
import type { Food } from "./types";

/** Remove curingas de LIKE e normaliza espaços. */
export const sanitizeQuery = (q: string) => q.replace(/[%_\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

export async function searchFoods(supabase: SupabaseClient, q: string, opts: { category?: string | null; limit?: number } = {}): Promise<Food[]> {
  const query = sanitizeQuery(q);
  if (query.length < 2) return [];
  const { data } = await supabase.rpc("search_foods", { q: query, max_rows: opts.limit ?? 40, cat: opts.category ?? null });
  return (data as Food[] | null) ?? [];
}

export async function getFood(supabase: SupabaseClient, id: string): Promise<Food | null> {
  const { data } = await supabase.from("foods").select("*").eq("id", id).maybeSingle();
  return (data as Food | null) ?? null;
}

export async function getFoodByBarcode(supabase: SupabaseClient, barcode: string): Promise<Food | null> {
  const { data } = await supabase.from("foods").select("*").eq("barcode", barcode).order("visibility").limit(1).maybeSingle();
  return (data as Food | null) ?? null;
}

export async function browseFoods(supabase: SupabaseClient, category: string | null, limit = 30): Promise<Food[]> {
  let q = supabase.from("foods").select("*").eq("visibility", "public").not("image_url", "is", null);
  if (category) q = q.eq("category", category);
  const { data } = await q.order("last_updated_at", { ascending: false }).limit(limit);
  return (data as Food[] | null) ?? [];
}

export async function countPublicFoods(supabase: SupabaseClient): Promise<number> {
  const { count } = await supabase.from("foods").select("id", { count: "estimated", head: true }).eq("visibility", "public");
  return count ?? 0;
}

export const FOOD_CATEGORIES = ["Bebidas", "Laticínios", "Cereais, pães e massas", "Snacks e doces", "Carnes, ovos e peixes", "Frutas, legumes e vegetais", "Molhos, óleos e condimentos", "Refeições e congelados", "Suplementos"];
