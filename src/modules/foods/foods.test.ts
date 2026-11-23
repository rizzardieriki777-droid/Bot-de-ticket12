import { describe, expect, it } from "vitest";
import { isBrazilianGtin, isValidGtin, normalizeBarcode } from "./gtin";
import { mapOffProduct } from "./off-mapper";
import { validateFood } from "./quality";

const base = { code: "7891000100103", product_name: "Leite Condensado", brands: "Moça, Nestlé", categories_tags: ["en:dairies"], countries_tags: ["en:brazil"], last_modified_t: 1_700_000_000,
  nutriments: { "energy-kcal_100g": 321, proteins_100g: 7.3, carbohydrates_100g: 55, sugars_100g: 55, fat_100g: 8, "saturated-fat_100g": 5, sodium_100g: 0.1 } };

describe("GTIN", () => {
  it("valida dígito verificador", () => {
    expect(isValidGtin("7891000100103")).toBe(true);
    expect(isValidGtin("7891000100104")).toBe(false);
    expect(isValidGtin("4006381333931")).toBe(true);
    expect(isValidGtin("123")).toBe(false);
  });
  it("normaliza UPC-A e reconhece prefixo brasileiro", () => {
    expect(normalizeBarcode("036000291452")).toBe("0036000291452");
    expect(normalizeBarcode("789 1000-100103")).toBe("7891000100103");
    expect(isBrazilianGtin("7891000100103")).toBe(true);
    expect(isBrazilianGtin("4006381333931")).toBe(false);
  });
});

describe("mapOffProduct", () => {
  it("mapeia produto válido preservando proveniência", () => {
    const r = mapOffProduct(base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.food).toMatchObject({ barcode: "7891000100103", brand: "Moça", category: "Laticínios", kcal_100g: 321, sodium_mg_100g: 100, source: "open_food_facts", confidence: "imported" });
    expect(r.food.source_url).toContain("openfoodfacts.org/product/7891000100103");
    expect(r.brazilian).toBe(true);
  });
  it("converte kJ em kcal e sal em sódio quando necessário", () => {
    const r = mapOffProduct({ ...base, nutriments: { "energy-kj_100g": 1343, proteins_100g: 7.3, carbohydrates_100g: 55, fat_100g: 8, salt_100g: 0.25 } });
    expect(r.ok && Math.round(r.food.kcal_100g!)).toBe(321);
    expect(r.ok && r.food.sodium_mg_100g).toBe(100);
  });
  it("campos ausentes ficam null, nunca zero", () => {
    const r = mapOffProduct(base);
    expect(r.ok && r.food.fiber_100g).toBeNull();
  });
  it("rejeita: código inválido, sem nutrientes, macros impossíveis, energia inconsistente", () => {
    expect(mapOffProduct({ ...base, code: "7891000100104" })).toMatchObject({ ok: false, reason: "invalid_barcode" });
    expect(mapOffProduct({ ...base, nutriments: { "energy-kcal_100g": 100 } })).toMatchObject({ ok: false, reason: "no_core_nutrients" });
    expect(mapOffProduct({ ...base, nutriments: { ...base.nutriments, proteins_100g: 60, carbohydrates_100g: 60 } })).toMatchObject({ ok: false, reason: "macros_exceed_100g" });
    expect(mapOffProduct({ ...base, nutriments: { ...base.nutriments, "energy-kcal_100g": 900 } })).toMatchObject({ ok: false, reason: "energy_inconsistent" });
    expect(mapOffProduct({ ...base, product_name: "", product_name_pt: "" })).toMatchObject({ ok: false, reason: "no_name" });
  });
  it("identifica bebidas como ml", () => {
    const r = mapOffProduct({ ...base, categories_tags: ["en:beverages"], serving_size: "200 ml" });
    expect(r.ok && r.food.per_unit).toBe("ml");
  });
  it("achocolatado em pó (porção em g) continua em gramas", () => {
    const r = mapOffProduct({ ...base, categories_tags: ["en:beverages", "en:cocoa-powders"], serving_size: "20 g" });
    expect(r.ok && r.food.per_unit).toBe("g");
  });
});

describe("validateFood", () => {
  it("açúcar maior que carboidrato é rejeitado", () => {
    expect(validateFood({ name: "x1", barcode: null, kcal_100g: 100, protein_100g: 1, carbs_100g: 20, fat_100g: 0, sugars_100g: 30, saturated_fat_100g: null, fiber_100g: null })).toBe("sugars_exceed_carbs");
  });
  it("água/zero calorias passa", () => {
    expect(validateFood({ name: "Água", barcode: null, kcal_100g: 0, protein_100g: 0, carbs_100g: 0, fat_100g: 0, sugars_100g: 0, saturated_fat_100g: 0, fiber_100g: 0 })).toBeNull();
  });
});

import { FoodIndex } from "./resolver";
import type { Food } from "./types";
describe("FoodIndex", () => {
  const mk = (id: string, name: string, brand: string | null, code: string | null): Food => ({ id, name, brand, barcode: code, category: null, image_url: null, ingredients_text: null, serving_size_g: null, serving_description: null, per_unit: "g",
    kcal_100g: 100, protein_100g: 5, carbs_100g: 10, sugars_100g: null, fat_100g: 3, saturated_fat_100g: null, fiber_100g: null, sodium_mg_100g: null, source: "open_food_facts", source_ref: code, source_url: null, license: null, confidence: "imported", countries: [], visibility: "public", created_by: null, source_updated_at: null, last_updated_at: "" });
  const idx = new FoodIndex([mk("1", "Aveia em Flocos Finos", "Quaker", "7891000000001"), mk("2", "Aveia", "Marca X", null), mk("3", "Iogurte Natural Desnatado", "Marca Y", null)]);
  it("resolve por código e por termos (sem acento, prefixo, marca)", () => {
    expect(idx.byCode("7891000000001")?.id).toBe("1");
    expect(idx.search("iogurte natural")?.id).toBe("3");
    expect(idx.search("aveia flocos")?.id).toBe("1");
    expect(idx.search("aveia", "quaker")?.id).toBe("1");
    expect(idx.search("chocolate")).toBeNull();
  });
});
