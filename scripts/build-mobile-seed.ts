/** Gera mobile/public/seed/recipes.json: receitas calculadas a partir do catálogo-semente (mesmo pipeline do servidor). */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { recipeDraft } from "../src/modules/recipes/draft";
import { buildRecipe } from "../src/modules/recipes/pipeline";
import { FoodIndex } from "../src/modules/foods/resolver";
import type { Food } from "../src/modules/foods/types";

const foods = JSON.parse(readFileSync("mobile/public/seed/foods.json", "utf8")) as Food[];
const index = new FoodIndex(foods);
const out: unknown[] = [];
for (const f of readdirSync("data/recipes").filter((f) => f.endsWith(".json"))) {
  for (const raw of JSON.parse(readFileSync(`data/recipes/${f}`, "utf8"))) {
    const d = recipeDraft.parse(raw);
    const r = buildRecipe(d, index, { publish: true });
    if (!r.ok) { console.warn(`✗ ${d.title}: ${r.issues.join(",")}`); continue; }
    out.push({ ...r.row, id: r.row.slug });
  }
}
writeFileSync("mobile/public/seed/recipes.json", JSON.stringify(out));
console.log(`${out.length} receitas`);
