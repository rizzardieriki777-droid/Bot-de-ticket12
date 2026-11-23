/**
 * Pipeline de receitas: rascunhos (data/recipes/*.json) → resolução de ingredientes no catálogo →
 * nutrição CALCULADA → portões de qualidade → gravação (pending) → revisão humana → publicação (validated).
 *
 *   npm run validate:recipes                              # dry-run contra o catálogo do Supabase
 *   npm run validate:recipes -- --foods data/foods.ndjson # dry-run contra um arquivo local
 *   npm run import:recipes                                # grava como "pending" (não aparece no app)
 *   npm run import:recipes -- --publish                   # grava como "validated" (após revisão)
 *
 * Opções: --dir data/recipes · --allow-search (resolve ingredientes por nome; revise o relatório!) · --report out.json
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { recipeDraft, type RecipeDraft } from "../src/modules/recipes/draft";
import { buildRecipe } from "../src/modules/recipes/pipeline";
import { FoodIndex } from "../src/modules/foods/resolver";
import type { Food } from "../src/modules/foods/types";

const argv = process.argv.slice(2);
const flag = (n: string) => argv.includes(`--${n}`);
const opt = (n: string) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const DRY = flag("dry-run") || process.argv[1]?.includes("validate");
const DIR = opt("dir") ?? "data/recipes";

async function loadFoods(): Promise<Food[]> {
  const file = opt("foods");
  if (file) return readFileSync(file, "utf8").split("\n").filter(Boolean).map((l, i) => ({ id: `file-${i}`, last_updated_at: "", ...JSON.parse(l) }) as Food);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ou use --foods arquivo.ndjson");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const out: Food[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("foods").select("*").eq("visibility", "public").range(from, from + 999);
    if (error) throw error;
    out.push(...(data as Food[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function main() {
  const foods = await loadFoods();
  const index = new FoodIndex(foods);
  console.log(`Catálogo carregado: ${index.size} alimentos.`);

  const drafts: RecipeDraft[] = [];
  let invalid = 0;
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".json"))) {
    const arr = JSON.parse(readFileSync(join(DIR, f), "utf8")) as unknown[];
    arr.forEach((raw, i) => {
      const p = recipeDraft.safeParse(raw);
      if (p.success) drafts.push(p.data);
      else { invalid++; console.error(`✗ ${f}[${i}] rascunho inválido: ${p.error.issues[0]?.path.join(".")}: ${p.error.issues[0]?.message}`); }
    });
  }

  const ok: Record<string, unknown>[] = [];
  const report: unknown[] = [];
  let rejected = 0;
  for (const d of drafts) {
    const r = buildRecipe(d, index, { allowSearch: flag("allow-search"), publish: flag("publish") });
    report.push(r);
    if (r.ok) { ok.push(r.row); console.log(`✓ ${d.title} — ${r.perServing.kcal} kcal · P${r.perServing.protein} C${r.perServing.carbs} G${r.perServing.fat} /porção`); }
    else { rejected++; console.log(`✗ ${d.title} — ${r.issues.join(", ")}${r.unresolved.length ? ` (sem dados: ${r.unresolved.join(", ")})` : ""}`); }
  }
  if (opt("report")) writeFileSync(opt("report")!, JSON.stringify(report, null, 2));
  console.log(`\nrascunhos: ${drafts.length + invalid} · aprovados: ${ok.length} · rejeitados: ${rejected} · inválidos: ${invalid}`);

  if (DRY || !ok.length) { console.log(DRY ? "Dry-run: nada gravado." : "Nada a gravar."); return; }
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { error } = await sb.from("recipes").upsert(ok, { onConflict: "slug" });
  if (error) throw error;
  console.log(`Gravadas ${ok.length} receitas (${flag("publish") ? "validated" : "pending"}).`);
}
main().catch((e) => { console.error(e); process.exit(1); });
