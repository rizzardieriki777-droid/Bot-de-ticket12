import { isBrazilianGtin, isValidGtin } from "./gtin";
import { validateFood, type RejectCode } from "./quality";
import type { FoodInsert } from "./types";

/** Campos solicitados à API do Open Food Facts. */
export const OFF_FIELDS = [
  "code", "product_name", "product_name_pt", "generic_name_pt", "brands", "categories_tags", "nutriments", "serving_size", "serving_quantity",
  "serving_quantity_unit", "ingredients_text_pt", "ingredients_text", "image_front_url", "last_modified_t", "countries_tags", "nutrition_data_per", "completeness",
].join(",");

export interface OffProduct {
  code?: string;
  product_name?: string; product_name_pt?: string; generic_name_pt?: string;
  brands?: string; categories_tags?: string[];
  nutriments?: Record<string, number | string | undefined>;
  serving_size?: string; serving_quantity?: number | string; serving_quantity_unit?: string;
  ingredients_text_pt?: string; ingredients_text?: string;
  image_front_url?: string; last_modified_t?: number;
  countries_tags?: string[]; completeness?: number;
  /** presentes no dump (não na API de busca) */
  images?: Record<string, { rev?: string | number }>; lang?: string; states_tags?: string[]; unique_scans_n?: number;
}

/** URL da foto frontal a partir do campo `images` do dump (a API de busca já entrega `image_front_url`). */
export function frontImageFromDump(code: string, images: OffProduct["images"], lang?: string): string | null {
  if (!images) return null;
  const keys = Object.keys(images).filter((k) => /^front_/.test(k) && images[k]?.rev != null);
  const key = keys.find((k) => k === `front_${lang}`) ?? keys.find((k) => k === "front_pt") ?? keys[0];
  if (!key) return null;
  const c = code.length <= 8 ? code : code.padStart(13, "0");
  const path = c.length <= 8 ? c : c.replace(/^(.{3})(.{3})(.{3})(.*)$/, "$1/$2/$3/$4");
  return `https://images.openfoodfacts.org/images/products/${path}/${key}.${images[key]!.rev}.400.jpg`;
}

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const r2 = (n: number | null) => (n == null ? null : Math.round(n * 100) / 100);

/** Tradução das categorias OFF mais comuns para rótulos em português (fallback: null). */
const CATEGORY_MAP: [RegExp, string][] = [
  [/en:(beverages|waters|sodas|juices|plant-based-beverages)/, "Bebidas"],
  [/en:(dairies|milks|yogurts|cheeses|fermented-milk)/, "Laticínios"],
  [/en:(breakfast-cereals|cereals-and-their-products|breads|biscuits|pastas|rice|flours|cereals-and-potatoes)/, "Cereais, pães e massas"],
  [/en:(snacks|crackers|chips|salty-snacks|sweet-snacks|chocolates|candies|confectioneries|cocoa-and-its-products)/, "Snacks e doces"],
  [/en:(meats|poultry|fishes|seafood|charcuteries|sausages|eggs|meat-based-products)/, "Carnes, ovos e peixes"],
  [/en:(fruits|vegetables|legumes|plant-based-foods|fruits-and-vegetables-based-foods|canned-foods)/, "Frutas, legumes e vegetais"],
  [/en:(sauces|condiments|spreads|fats|oils|dressings)/, "Molhos, óleos e condimentos"],
  [/en:(frozen-foods|meals|prepared-meals|pizzas)/, "Refeições e congelados"],
  [/en:(dietary-supplements|protein|sports-nutrition)/, "Suplementos"],
];
export function mapCategory(tags: string[] | undefined): string | null {
  const joined = (tags ?? []).join(" ");
  for (const [re, label] of CATEGORY_MAP) if (re.test(joined)) return label;
  return null;
}

export type MapResult = { ok: true; food: FoodInsert; brazilian: boolean } | { ok: false; reason: RejectCode | "no_code"; code?: string };

/** Converte um produto do Open Food Facts em `FoodInsert`, aplicando validações. Nunca preenche dado ausente com zero. */
export function mapOffProduct(p: OffProduct): MapResult {
  const code = (p.code ?? "").trim();
  if (!code) return { ok: false, reason: "no_code" };
  if (!isValidGtin(code)) return { ok: false, reason: "invalid_barcode", code };

  const n = p.nutriments ?? {};
  let kcal = num(n["energy-kcal_100g"]);
  if (kcal == null) { const kj = num(n["energy-kj_100g"] ?? n["energy_100g"]); if (kj != null) kcal = kj / 4.184; }
  let sodiumMg = num(n["sodium_100g"]) != null ? num(n["sodium_100g"])! * 1000 : null;
  if (sodiumMg == null && num(n["salt_100g"]) != null) sodiumMg = (num(n["salt_100g"])! / 2.5) * 1000;

  const name = (p.product_name_pt || p.product_name || p.generic_name_pt || "").trim().replace(/\s+/g, " ");
  const tags = p.categories_tags ?? [];
  const joinedTags = tags.join(" ");
  const servingText = p.serving_size ?? "";
  const mlServing = /\d\s*ml\b/i.test(servingText) || p.serving_quantity_unit === "ml";
  const gServing = /\d\s*g\b/i.test(servingText) && !mlServing;
  const dryBeverage = /powder|mix|preparation|dehydrated|instant|concentrate|syrup|capsule/.test(joinedTags);
  // líquido (ml) quando a porção é em ml; ou categoria de bebida pronta sem sinais de pó/xarope e sem porção em g
  const isLiquid = mlServing || (/en:(beverages|waters|sodas|juices)/.test(joinedTags) && !dryBeverage && !gServing);
  const servingG = num(p.serving_quantity);
  const brand = (p.brands ?? "").split(",")[0]?.trim() || null;

  const food: FoodInsert = {
    barcode: code, name: name.slice(0, 300), brand: brand ? brand.slice(0, 120) : null, category: mapCategory(tags),
    image_url: (p.image_front_url ?? frontImageFromDump(code, p.images, p.lang))?.startsWith("https://") ? (p.image_front_url ?? frontImageFromDump(code, p.images, p.lang)) : null,
    ingredients_text: (p.ingredients_text_pt || p.ingredients_text || "").trim().slice(0, 2000) || null,
    serving_size_g: servingG && servingG > 0 && servingG <= 2000 ? servingG : null,
    serving_description: p.serving_size?.trim().slice(0, 80) || null,
    per_unit: isLiquid ? "ml" : "g",
    kcal_100g: r2(kcal), protein_100g: r2(num(n["proteins_100g"])), carbs_100g: r2(num(n["carbohydrates_100g"])),
    sugars_100g: r2(num(n["sugars_100g"])), fat_100g: r2(num(n["fat_100g"])), saturated_fat_100g: r2(num(n["saturated-fat_100g"])),
    fiber_100g: r2(num(n["fiber_100g"])), sodium_mg_100g: r2(sodiumMg),
    source: "open_food_facts", source_ref: code, source_url: `https://world.openfoodfacts.org/product/${code}`,
    license: "ODbL 1.0 (dados) · imagens CC BY-SA", confidence: "imported",
    countries: (p.countries_tags ?? []).map((c) => c.replace(/^en:/, "")).slice(0, 40),
    visibility: "public", created_by: null,
    source_updated_at: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString() : null,
  };
  const reason = validateFood(food);
  if (reason) return { ok: false, reason, code };
  return { ok: true, food, brazilian: isBrazilianGtin(code) };
}
