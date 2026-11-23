import { nutrientsOf, type Food } from "@/modules/foods/types";
import type { FoodIndex } from "@/modules/foods/resolver";
import { checkRecipe, computeRecipeNutrition, slugify, type RecipeIssue } from "./compute";
import type { RecipeDraft } from "./draft";

export interface ResolutionLine { ingredient: string; grams: number; matched: string | null; barcode: string | null; method: "barcode" | "search" | "none" }

export type PipelineResult =
  | { ok: true; row: Record<string, unknown>; resolution: ResolutionLine[]; perServing: { kcal: number; protein: number; carbs: number; fat: number; fiber: number }; warnings: string[] }
  | { ok: false; slug: string; title: string; issues: (RecipeIssue | "unresolved_ingredient")[]; resolution: ResolutionLine[]; unresolved: string[] };

/**
 * Draft → linha pronta para `recipes`. Nutrição CALCULADA dos alimentos do catálogo; qualquer ingrediente
 * não resolvido derruba a receita (não preenchemos lacunas com valores inventados).
 */
export function buildRecipe(draft: RecipeDraft, index: FoodIndex, opts: { allowSearch?: boolean; publish?: boolean } = {}): PipelineResult {
  const resolution: ResolutionLine[] = [];
  const resolved: { name: string; grams: number; per100: ReturnType<typeof nutrientsOf> | null; food: Food | null }[] = [];
  for (const ing of draft.ingredients) {
    let food: Food | null = null;
    let method: ResolutionLine["method"] = "none";
    if ("barcode" in ing.food) { food = index.byCode(ing.food.barcode); method = food ? "barcode" : "none"; }
    else if (opts.allowSearch) { food = index.search(ing.food.search, ing.food.brand); method = food ? "search" : "none"; }
    resolution.push({ ingredient: ing.name, grams: ing.grams, matched: food ? `${food.name}${food.brand ? ` — ${food.brand}` : ""}` : null, barcode: food?.barcode ?? null, method });
    resolved.push({ name: ing.name, grams: ing.grams, per100: food ? nutrientsOf(food) : null, food });
  }
  const slug = slugify(draft.title);
  const nutrition = computeRecipeNutrition(resolved.map((r) => ({ name: r.name, grams: r.grams, per100: r.per100 })), draft.servings);
  const totalGrams = draft.ingredients.reduce((a, i) => a + i.grams, 0);
  const issues: (RecipeIssue | "unresolved_ingredient")[] = checkRecipe(nutrition, { servings: draft.servings, ingredientCount: draft.ingredients.length, stepCount: draft.steps.length, totalGrams });
  if (nutrition.unresolved.length) issues.unshift("unresolved_ingredient");
  if (issues.length) return { ok: false, slug, title: draft.title, issues, resolution, unresolved: nutrition.unresolved };

  const warnings: string[] = [];
  if (resolved.some((r) => r.food?.per_unit === "ml")) warnings.push("Ingredientes líquidos tratados com densidade ≈ 1 g/ml.");
  const p = nutrition.perServing;
  return {
    ok: true, resolution, perServing: p, warnings,
    row: {
      slug, category: draft.category, subcategory: draft.subcategory ?? null, title: draft.title, description: draft.description ?? null,
      image_url: draft.image_url ?? null, image_credit: draft.image_credit ?? null, prep_minutes: draft.prep_minutes ?? null, difficulty: draft.difficulty ?? null,
      servings: draft.servings,
      ingredients: draft.ingredients.map((ing, i) => ({ name: ing.name, grams: ing.grams, household: ing.household ?? null, food_id: resolved[i]!.food?.id ?? null })),
      steps: draft.steps, kcal_serving: p.kcal, protein_g: p.protein, carbs_g: p.carbs, fat_g: p.fat, fiber_g: p.fiber, tags: draft.tags ?? [], ingredient_names: draft.ingredients.map((i) => i.name.toLowerCase()).join(" | "),
      nutrition_method: "computed_from_foods", source_name: draft.source_name, source_url: draft.source_url ?? null, license: draft.license ?? null,
      validation_status: opts.publish ? "validated" : "pending",
    },
  };
}
