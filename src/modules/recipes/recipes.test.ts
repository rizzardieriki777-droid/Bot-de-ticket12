import { describe, expect, it } from "vitest";
import { checkRecipe, computeRecipeNutrition, slugify } from "./compute";
import { recipeDraft } from "./draft";

// Valores FICTÍCIOS apenas para testar a aritmética (não são dados nutricionais reais).
const A = { kcal: 400, protein: 10, carbs: 70, sugars: null, fat: 8, saturatedFat: null, fiber: 10, sodium: null };
const B = { kcal: 60, protein: 3, carbs: 5, sugars: null, fat: 3, saturatedFat: null, fiber: 0, sodium: null };

describe("computeRecipeNutrition", () => {
  it("soma ingredientes e divide por porções", () => {
    const n = computeRecipeNutrition([{ name: "a", grams: 100, per100: A }, { name: "b", grams: 200, per100: B }], 2);
    expect(n.total.kcal).toBe(520);
    expect(n.perServing.kcal).toBe(260);
    expect(n.perServing.protein).toBe(8);
    expect(n.coverage).toBe(1);
  });
  it("ingrediente sem dados reduz a cobertura e é listado", () => {
    const n = computeRecipeNutrition([{ name: "a", grams: 100, per100: A }, { name: "mistério", grams: 100, per100: null }], 1);
    expect(n.coverage).toBe(0.5);
    expect(n.unresolved).toEqual(["mistério"]);
    expect(checkRecipe(n, { servings: 1, ingredientCount: 2, stepCount: 1, totalGrams: 200 })).toContain("low_coverage");
  });
  it("aprova receita coerente e reprova implausíveis", () => {
    const ok = computeRecipeNutrition([{ name: "a", grams: 100, per100: A }, { name: "b", grams: 200, per100: B }], 2);
    expect(checkRecipe(ok, { servings: 2, ingredientCount: 2, stepCount: 3, totalGrams: 300 })).toEqual([]);
    expect(checkRecipe(ok, { servings: 2, ingredientCount: 2, stepCount: 0, totalGrams: 300 })).toContain("no_steps");
    expect(checkRecipe(ok, { servings: 2, ingredientCount: 2, stepCount: 1, totalGrams: 10 })).toContain("ingredient_mass_implausible");
  });
});

describe("recipeDraft / slug", () => {
  const base = { title: "Panqueca de aveia", category: "doces", servings: 2, source_name: "ZENNVY", steps: ["Misture tudo e leve ao fogo."],
    ingredients: [{ name: "Aveia", grams: 50, food: { search: "aveia" } }, { name: "Ovo", grams: 100, food: { barcode: "7891000100103" } }] };
  it("valida rascunho", () => {
    expect(recipeDraft.safeParse(base).success).toBe(true);
    expect(recipeDraft.safeParse({ ...base, subcategory: "Mousses" }).success).toBe(true);
    expect(recipeDraft.safeParse({ ...base, subcategory: "Almoços saudáveis" }).success).toBe(false);
    expect(recipeDraft.safeParse({ ...base, ingredients: [base.ingredients[0]] }).success).toBe(false);
  });
  it("slug sem acentos", () => { expect(slugify("Brownie de Feijão-Preto & Cacau!")).toBe("brownie-de-feijao-preto-cacau"); });
});
