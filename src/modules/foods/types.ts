import type { NutrientsPer100g } from "@/modules/nutrition/types";

export type FoodSource = "open_food_facts" | "manufacturer" | "taco" | "user" | "manual_admin";
export type Confidence = "verified" | "imported" | "user_submitted" | "flagged";

export interface Food {
  id: string;
  barcode: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  image_url: string | null;
  ingredients_text: string | null;
  serving_size_g: number | null;
  serving_description: string | null;
  per_unit: "g" | "ml";
  kcal_100g: number | null;
  protein_100g: number | null;
  carbs_100g: number | null;
  sugars_100g: number | null;
  fat_100g: number | null;
  saturated_fat_100g: number | null;
  fiber_100g: number | null;
  sodium_mg_100g: number | null;
  source: FoodSource;
  source_ref: string | null;
  source_url: string | null;
  license: string | null;
  confidence: Confidence;
  countries: string[];
  visibility: "public" | "private";
  created_by: string | null;
  source_updated_at: string | null;
  last_updated_at: string;
}

/** Linha pronta para inserir (importador / cadastro manual). */
export type FoodInsert = Omit<Food, "id" | "last_updated_at">;

export const SOURCE_LABEL: Record<FoodSource, string> = {
  open_food_facts: "Open Food Facts", manufacturer: "Fabricante", taco: "TACO (UNICAMP)", user: "Cadastro do usuário", manual_admin: "Equipe ZENNVY",
};
export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  verified: "Verificado", imported: "Importado de base pública", user_submitted: "Informado por usuário", flagged: "Dados contestados",
};

export function nutrientsOf(f: Pick<Food, "kcal_100g" | "protein_100g" | "carbs_100g" | "sugars_100g" | "fat_100g" | "saturated_fat_100g" | "fiber_100g" | "sodium_mg_100g">): NutrientsPer100g {
  const n = (v: number | null) => (v == null ? null : Number(v));
  return { kcal: n(f.kcal_100g), protein: n(f.protein_100g), carbs: n(f.carbs_100g), sugars: n(f.sugars_100g), fat: n(f.fat_100g), saturatedFat: n(f.saturated_fat_100g), fiber: n(f.fiber_100g), sodium: n(f.sodium_mg_100g) };
}
