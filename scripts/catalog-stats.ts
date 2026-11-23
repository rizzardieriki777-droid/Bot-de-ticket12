/** Mostra o tamanho REAL do catálogo contra as metas (5.000 produtos / 2.000 receitas). */
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const count = async (t: string, f?: (q: any) => any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    let q = sb.from(t).select("id", { count: "exact", head: true }); if (f) q = f(q);
    const { count: c, error } = await q; if (error) throw error; return c ?? 0;
  };
  const foods = await count("foods", (q) => q.eq("visibility", "public"));
  const foodsBr = await count("foods", (q) => q.eq("visibility", "public").or("barcode.like.789%,barcode.like.790%"));
  const recipes = await count("recipes", (q) => q.eq("validation_status", "validated"));
  const pending = await count("recipes", (q) => q.eq("validation_status", "pending"));
  const bar = (n: number, goal: number) => `${n.toLocaleString("pt-BR")} / ${goal.toLocaleString("pt-BR")} (${Math.min(100, Math.round((n / goal) * 100))}%)`;
  console.log(`Produtos (Zennvy Food):  ${bar(foods, 5000)}  · com GTIN brasileiro: ${foodsBr}`);
  console.log(`Receitas validadas:      ${bar(recipes, 2000)}  · pendentes de revisão: ${pending}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
