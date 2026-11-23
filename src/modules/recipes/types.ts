export type RecipeCategory = "doces" | "salgados" | "bebidas";
export type Difficulty = "facil" | "medio" | "dificil";

export const CATEGORY_LABEL: Record<RecipeCategory, string> = { doces: "Doces", salgados: "Salgados", bebidas: "Bebidas" };
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { facil: "Fácil", medio: "Médio", dificil: "Difícil" };
export const SUBCATEGORIES: Record<RecipeCategory, string[]> = {
  doces: ["Bolos fit", "Brownies", "Mousses", "Sobremesas", "Sorvetes", "Panquecas doces", "Doces proteicos", "Receitas com frutas", "Sobremesas leves"],
  salgados: ["Almoços saudáveis", "Jantares", "Sanduíches", "Pizzas fit", "Tortas", "Omeletes", "Massas", "Receitas com frango", "Receitas com peixe", "Preparações com legumes"],
  bebidas: ["Vitaminas", "Sucos", "Smoothies", "Shakes proteicos", "Bebidas com frutas", "Bebidas refrescantes"],
};

export interface RecipeIngredient {
  name: string;
  grams: number;
  /** medida caseira, ex.: "2 colheres de sopa" */
  household: string | null;
  food_id: string | null;
}

export interface Recipe {
  id: string;
  slug: string;
  category: RecipeCategory;
  subcategory: string | null;
  title: string;
  description: string | null;
  image_url: string | null;
  image_credit: string | null;
  prep_minutes: number | null;
  difficulty: Difficulty | null;
  servings: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  kcal_serving: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  tags: string[];
  ingredient_names: string;
  nutrition_method: "computed_from_foods" | "source_provided";
  source_name: string;
  source_url: string | null;
  license: string | null;
  validation_status: "pending" | "validated" | "rejected";
}
