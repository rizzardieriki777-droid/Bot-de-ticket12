import type { Food } from "./types";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** Índice em memória do catálogo para resolver ingredientes de receitas (usado pelos scripts e testes). */
export class FoodIndex {
  private byBarcode = new Map<string, Food>();
  private entries: { food: Food; text: string; tokens: Set<string> }[] = [];

  constructor(foods: Food[]) {
    for (const f of foods) {
      if (f.barcode) this.byBarcode.set(f.barcode, f);
      const text = norm(`${f.name} ${f.brand ?? ""}`);
      this.entries.push({ food: f, text, tokens: new Set(text.split(" ")) });
    }
  }
  get size() { return this.entries.length; }

  byCode(code: string): Food | null { return this.byBarcode.get(code) ?? null; }

  /** Todos os termos da busca precisam aparecer (por prefixo de palavra). Desempate: nome mais curto e dados completos. */
  search(query: string, brand?: string): Food | null {
    const terms = norm(query).split(" ").filter(Boolean);
    const brandNorm = brand ? norm(brand) : null;
    let best: { food: Food; score: number } | null = null;
    for (const e of this.entries) {
      if (!terms.every((t) => [...e.tokens].some((tok) => tok === t || tok.startsWith(t)))) continue;
      if (brandNorm && !e.text.includes(brandNorm)) continue;
      const f = e.food;
      if (f.kcal_100g == null || f.protein_100g == null || f.carbs_100g == null || f.fat_100g == null) continue;
      const score = (f.confidence === "verified" ? 20 : 0) + (f.fiber_100g != null ? 3 : 0) - e.text.length / 10 + (e.tokens.size > 0 && terms.every((t) => e.tokens.has(t)) ? 10 : 0);
      if (!best || score > best.score) best = { food: f, score };
    }
    return best?.food ?? null;
  }
}
