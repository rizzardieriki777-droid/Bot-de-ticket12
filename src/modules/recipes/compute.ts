import { scaleNutrients } from "@/modules/nutrition/portions";
import type { NutrientsPer100g } from "@/modules/nutrition/types";

export interface ResolvedIngredient { name: string; grams: number; per100: NutrientsPer100g | null }

export interface RecipeNutrition {
  perServing: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  total: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  /** fração da massa total de ingredientes com dados nutricionais (0–1) */
  coverage: number;
  /** ingredientes sem dados */
  unresolved: string[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Calcula a nutrição por porção somando os ingredientes (gramas × valor por 100 g do catálogo). */
export function computeRecipeNutrition(ings: ResolvedIngredient[], servings: number): RecipeNutrition {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  let massAll = 0, massKnown = 0;
  const unresolved: string[] = [];
  for (const i of ings) {
    massAll += i.grams;
    if (!i.per100 || i.per100.kcal == null) { unresolved.push(i.name); continue; }
    massKnown += i.grams;
    const { macros } = scaleNutrients(i.per100, i.grams);
    total.kcal += macros.kcal; total.protein += macros.protein; total.carbs += macros.carbs; total.fat += macros.fat; total.fiber += macros.fiber;
  }
  const per = (v: number) => r1(v / Math.max(1, servings));
  return {
    total: { kcal: Math.round(total.kcal), protein: r1(total.protein), carbs: r1(total.carbs), fat: r1(total.fat), fiber: r1(total.fiber) },
    perServing: { kcal: Math.round(total.kcal / Math.max(1, servings)), protein: per(total.protein), carbs: per(total.carbs), fat: per(total.fat), fiber: per(total.fiber) },
    coverage: massAll > 0 ? massKnown / massAll : 0,
    unresolved,
  };
}

export type RecipeIssue =
  | "low_coverage" | "too_few_ingredients" | "no_steps" | "kcal_implausible" | "macro_energy_mismatch" | "protein_implausible" | "servings_invalid" | "ingredient_mass_implausible";

/** Portões de qualidade de uma receita calculada. Retorna a lista de problemas (vazia = ok). */
export function checkRecipe(n: RecipeNutrition, meta: { servings: number; ingredientCount: number; stepCount: number; totalGrams: number }): RecipeIssue[] {
  const issues: RecipeIssue[] = [];
  if (n.coverage < 0.9) issues.push("low_coverage");
  if (meta.ingredientCount < 2) issues.push("too_few_ingredients");
  if (meta.stepCount < 1) issues.push("no_steps");
  if (meta.servings < 1 || meta.servings > 100) issues.push("servings_invalid");
  const gPerServing = meta.totalGrams / Math.max(1, meta.servings);
  if (gPerServing < 15 || gPerServing > 1500) issues.push("ingredient_mass_implausible");
  const k = n.perServing;
  if (k.kcal < 0 || k.kcal > 1800) issues.push("kcal_implausible");
  // 4/4/9 deve aproximar as kcal somadas (tolerância para fibra/álcool/arredondamentos)
  const calc = k.protein * 4 + k.carbs * 4 + k.fat * 9;
  if (k.kcal > 20 && Math.abs(k.kcal - calc) > Math.max(40, calc * 0.3)) issues.push("macro_energy_mismatch");
  if (k.protein > 120) issues.push("protein_implausible");
  return issues;
}

export function slugify(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
