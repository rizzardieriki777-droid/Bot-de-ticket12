import { db } from "../db";
import type { Food } from "@/modules/foods/types";
import { mapOffProduct, OFF_FIELDS, type OffProduct } from "@/modules/foods/off-mapper";
import { isValidGtin, normalizeBarcode } from "@/modules/foods/gtin";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

let cache: { foods: Food[]; text: string[] } | null = null;
export function invalidateFoodCache() { cache = null; }

export async function searchFoods(q: string, category?: string | null, limit = 40): Promise<Food[]> {
  if (!cache) { const foods = await db.foods.toArray(); cache = { foods, text: foods.map((f) => norm(`${f.name} ${f.brand ?? ""}`)) }; }
  const terms = norm(q).split(" ").filter(Boolean);
  if (!terms.length) return [];
  const scored: { f: Food; s: number }[] = [];
  cache.foods.forEach((f, i) => {
    if (category && f.category !== category) return;
    const t = cache!.text[i]!;
    if (!terms.every((x) => t.includes(x))) return;
    const words = t.split(" ");
    const starts = terms.filter((x) => words.some((w) => w.startsWith(x))).length;
    scored.push({ f, s: starts * 10 + (f.source === "user" ? 5 : 0) - t.length / 20 });
  });
  return scored.sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.f);
}

export async function browseFoods(category: string | null, limit = 30): Promise<Food[]> {
  const all = await db.foods.toArray();
  return all.filter((f) => f.image_url && (!category || f.category === category)).slice(0, limit);
}

/** Código de barras: catálogo local → Open Food Facts direto do aparelho (validado e guardado localmente). */
export async function lookupBarcode(raw: string): Promise<{ food?: Food; error?: string }> {
  const code = normalizeBarcode(raw);
  if (!code) return { error: "Código de barras inválido. Use 8, 12, 13 ou 14 dígitos." };
  if (!isValidGtin(code)) return { error: "Dígito verificador inválido — confira os números." };
  const local = await db.foods.where("barcode").equals(code).first();
  if (local) return { food: local };
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`, { signal: AbortSignal.timeout(10_000) });
    if (res.ok) {
      const j = (await res.json()) as { status?: number; product?: OffProduct };
      if (j.status === 1 && j.product) {
        const m = mapOffProduct({ ...j.product, code });
        if (!m.ok) return { error: "Produto encontrado, mas os dados nutricionais da fonte estão incompletos ou inconsistentes. Cadastre manualmente a partir da embalagem." };
        const food: Food = { ...m.food, id: `off-${code}`, last_updated_at: new Date().toISOString() };
        await db.foods.put(food); invalidateFoodCache();
        return { food };
      }
    }
    return { error: "Produto não encontrado. Você pode cadastrá-lo a partir da embalagem." };
  } catch {
    return { error: "Sem conexão para consultar o Open Food Facts. Cadastre manualmente ou tente com internet." };
  }
}
