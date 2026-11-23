/**
 * Importador do catálogo Zennvy Food a partir do Open Food Facts (ODbL).
 *
 *   npm run import:off -- --target 5000 --out data/foods.ndjson          # só baixa e valida
 *   npm run import:off -- --target 5000 --upsert                         # grava no Supabase (service role)
 *
 * Carga em massa (RECOMENDADO para ≥ 1.000 itens — a API pública limita extração e responde 401/429):
 *   npm run import:off -- --from-dump https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz --target 5000 --upsert
 *   (ou aponte para um .jsonl.gz já baixado). Faz streaming, filtra "vendido no Brasil + tabela nutricional completa",
 *   para ao reunir o dobro da meta e fica com os mais escaneados.
 * API (retomável):  --start-page N
 *
 * Boas práticas: User-Agent identificado, ≤ 10 buscas/min (limite do OFF), retry com backoff.
 * Só entra no catálogo o que passa nos portões de qualidade (src/modules/foods/quality.ts).
 * Atribuição obrigatória (ODbL): exibimos fonte, link e licença em cada produto.
 */
import { mkdirSync, writeFileSync, appendFileSync, createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { dirname } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { mapOffProduct, OFF_FIELDS, type OffProduct } from "../src/modules/foods/off-mapper";
import type { FoodInsert } from "../src/modules/foods/types";

const args = new Map<string, string | true>();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i]!;
  if (a.startsWith("--")) { const next = process.argv[i + 1]; if (next && !next.startsWith("--")) { args.set(a.slice(2), next); i++; } else args.set(a.slice(2), true); }
}
const TARGET = Number(args.get("target") ?? 5000);
const MAX_PAGES = Number(args.get("max-pages") ?? 400);
const OUT = String(args.get("out") ?? "data/foods.ndjson");
const UPSERT = args.has("upsert");
const BR_ONLY = args.has("brazilian-only"); // somente códigos GS1 Brasil (789/790)
const DUMP = args.get("from-dump") ? String(args.get("from-dump")) : null;
const START_PAGE = Number(args.get("start-page") ?? 1);
const DELAY_MS = Number(args.get("delay-ms") ?? 6500);
const UA = "ZennvyImporter/0.1 (catalog import; respects OFF rate limits)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchPage(page: number): Promise<OffProduct[]> {
  const url = new URL("https://world.openfoodfacts.org/api/v2/search");
  url.search = new URLSearchParams({
    countries_tags_en: "brazil", states_tags: "en:nutrition-facts-completed", sort_by: "unique_scans_n",
    page_size: "100", page: String(page), fields: OFF_FIELDS,
  }).toString();
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) });
      if (res.status === 429 || res.status === 401 || res.status === 403 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} (não recuperável)`);
      const json = (await res.json()) as { products?: OffProduct[] };
      return json.products ?? [];
    } catch (e) {
      if (attempt === 5 || String(e).includes("não recuperável")) throw e;
      const wait = (String(e).includes("401") || String(e).includes("429") ? 60_000 : 3000) * 2 ** (attempt - 1);
      console.warn(`  página ${page}: ${String(e)} — nova tentativa em ${wait / 1000}s`);
      await sleep(wait);
    }
  }
  return [];
}


/** Lê o dump oficial (jsonl.gz) em streaming. Candidatos válidos são ranqueados por popularidade (unique_scans_n). */
async function* dumpLines(src: string): AsyncGenerator<string> {
  let input: Readable;
  if (/^https?:\/\//.test(src)) {
    const res = await fetch(src, { headers: { "User-Agent": UA }, redirect: "follow" });
    if (!res.ok || !res.body) throw new Error(`Falha ao baixar o dump: HTTP ${res.status}`);
    input = Readable.fromWeb(res.body as never);
  } else input = createReadStream(src);
  const rl = createInterface({ input: input.pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) yield line;
}

async function runDump(src: string) {
  const pool: { food: FoodInsert; scans: number; brazilian: boolean }[] = [];
  const rejected: Record<string, number> = {};
  const seen = new Set<string>();
  let scanned = 0;
  for await (const line of dumpLines(src)) {
    scanned++;
    if (scanned % 200_000 === 0) console.log(`  ${scanned.toLocaleString("pt-BR")} linhas lidas · candidatos ${pool.length}`);
    if (!line.includes("en:brazil")) continue; // pré-filtro barato antes do JSON.parse
    let p: OffProduct;
    try { p = JSON.parse(line) as OffProduct; } catch { continue; }
    if (!p.countries_tags?.includes("en:brazil") || !p.states_tags?.includes("en:nutrition-facts-completed")) continue;
    const r = mapOffProduct(p);
    if (!r.ok) { rejected[r.reason] = (rejected[r.reason] ?? 0) + 1; continue; }
    if (BR_ONLY && !r.brazilian) continue;
    if (seen.has(r.food.barcode!)) continue;
    seen.add(r.food.barcode!);
    pool.push({ food: r.food, scans: p.unique_scans_n ?? 0, brazilian: r.brazilian });
    if (pool.length >= TARGET * 2) break;
  }
  pool.sort((a, b) => b.scans - a.scans);
  const chosen = pool.slice(0, TARGET);
  writeFileSync(OUT, chosen.map((c) => JSON.stringify(c.food)).join("\n") + (chosen.length ? "\n" : ""));
  if (UPSERT && chosen.length) {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    for (let i = 0; i < chosen.length; i += 500) {
      const { error } = await supabase.from("foods").upsert(chosen.slice(i, i + 500).map((c) => c.food), { onConflict: "source,source_ref" });
      if (error) throw new Error(`Falha no upsert: ${error.message}`);
    }
  }
  console.log("\n── Relatório (dump) ──");
  console.log(`linhas lidas: ${scanned.toLocaleString("pt-BR")} · candidatos válidos: ${pool.length} · selecionados: ${chosen.length}`);
  console.log(`com GTIN brasileiro: ${chosen.filter((c) => c.brazilian).length} · com foto: ${chosen.filter((c) => c.food.image_url).length}`);
  console.log("rejeitados por motivo:", rejected);
  console.log(UPSERT ? "Gravado no Supabase." : `Arquivo de revisão: ${OUT}`);
  if (chosen.length < TARGET) console.log(`⚠ Meta de ${TARGET} não atingida. Não complete com dados inventados.`);
}

async function main() {
  mkdirSync(dirname(OUT), { recursive: true });
  if (UPSERT && (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY para --upsert.");
  if (DUMP) return runDump(DUMP);
  writeFileSync(OUT, "");
  const supabase = UPSERT
    ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
    : null;
  if (UPSERT && (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY para --upsert.");

  const seen = new Set<string>();
  const accepted: FoodInsert[] = [];
  const rejected: Record<string, number> = {};
  let fetched = 0, brazilian = 0, withImage = 0, withServing = 0;

  for (let page = START_PAGE; page <= MAX_PAGES && accepted.length < TARGET; page++) {
    const products = await fetchPage(page);
    if (!products.length) { console.log(`Página ${page} vazia — fim dos resultados.`); break; }
    const batch: FoodInsert[] = [];
    for (const p of products) {
      fetched++;
      const r = mapOffProduct(p);
      if (!r.ok) { rejected[r.reason] = (rejected[r.reason] ?? 0) + 1; continue; }
      if (BR_ONLY && !r.brazilian) { rejected["non_brazilian_barcode"] = (rejected["non_brazilian_barcode"] ?? 0) + 1; continue; }
      if (seen.has(r.food.barcode!)) { rejected["duplicate"] = (rejected["duplicate"] ?? 0) + 1; continue; }
      seen.add(r.food.barcode!);
      if (r.brazilian) brazilian++;
      if (r.food.image_url) withImage++;
      if (r.food.serving_size_g) withServing++;
      batch.push(r.food);
    }
    accepted.push(...batch);
    appendFileSync(OUT, batch.map((b) => JSON.stringify(b)).join("\n") + (batch.length ? "\n" : ""));
    if (supabase && batch.length) {
      const { error } = await supabase.from("foods").upsert(batch, { onConflict: "source,source_ref" });
      if (error) throw new Error(`Falha no upsert (página ${page}): ${error.message}`);
    }
    console.log(`página ${page}: +${batch.length} aceitos (total ${accepted.length}/${TARGET}, lidos ${fetched})`);
    await sleep(DELAY_MS);
  }

  console.log("\n── Relatório ──");
  console.log(`lidos: ${fetched} · aceitos: ${accepted.length} · taxa: ${fetched ? Math.round((accepted.length / fetched) * 100) : 0}%`);
  console.log(`com GTIN brasileiro (789/790): ${brazilian} · com foto: ${withImage} · com porção: ${withServing}`);
  console.log("rejeitados por motivo:", rejected);
  console.log(UPSERT ? "Gravado no Supabase." : `Arquivo de revisão: ${OUT} (use --upsert para gravar).`);
  if (accepted.length < TARGET) console.log(`⚠ Meta de ${TARGET} não atingida com estes filtros. Não complete com dados inventados: amplie a fonte (ex.: sem --brazilian-only) ou importe outras bases legítimas.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
