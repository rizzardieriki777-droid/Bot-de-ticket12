import type { Metadata } from "next";
import Link from "next/link";
import { RecipeCard } from "@/components/recipes/RecipeCard";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Form";
import { getUserContext } from "@/lib/context";
import { countRecipes, getFavoriteIds, listRecipes } from "@/modules/recipes/queries";
import { CATEGORY_LABEL, SUBCATEGORIES, type RecipeCategory } from "@/modules/recipes/types";

export const metadata: Metadata = { title: "Zennvy Recipes" };

type SP = { cat?: string; sub?: string; q?: string; ing?: string; kcal?: string; prot?: string; min?: string; fav?: string };
const num = (v?: string) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };

export default async function RecipesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, user } = await getUserContext();
  const cat = (["doces", "salgados", "bebidas"] as const).find((c) => c === sp.cat) ?? null;
  const favIds = await getFavoriteIds(supabase, user.id);
  const [recipes, total] = await Promise.all([
    listRecipes(supabase, { category: cat, subcategory: cat && sp.sub && SUBCATEGORIES[cat].includes(sp.sub) ? sp.sub : null, q: sp.q, ingredient: sp.ing, maxKcal: num(sp.kcal), minProtein: num(sp.prot), maxMinutes: num(sp.min), favoritesOnly: sp.fav === "1" }, favIds),
    countRecipes(supabase),
  ]);
  const href = (patch: Partial<SP>) => { const q = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]); return `/recipes${q.size ? `?${q}` : ""}`; };
  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-xs font-bold ${active ? "border-transparent bg-brand text-ink" : "border-line text-muted hover:text-fg"}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Zennvy Recipes" subtitle={total > 0 ? `${total.toLocaleString("pt-BR")} receitas com nutrição calculada a partir do catálogo Zennvy Food.` : "Receitas fit com informações nutricionais completas."} />
      <div className="flex flex-wrap gap-1.5">
        <Link href={href({ cat: undefined, sub: undefined })} className={chip(!cat)}>Todas</Link>
        {(Object.keys(CATEGORY_LABEL) as RecipeCategory[]).map((c) => <Link key={c} href={href({ cat: c, sub: undefined })} className={chip(cat === c)}>{CATEGORY_LABEL[c]}</Link>)}
        <Link href={href({ fav: sp.fav === "1" ? undefined : "1" })} className={chip(sp.fav === "1")}>★ Favoritas</Link>
      </div>
      {cat && <div className="flex flex-wrap gap-1.5">{SUBCATEGORIES[cat].map((s) => <Link key={s} href={href({ sub: sp.sub === s ? undefined : s })} className={chip(sp.sub === s)}>{s}</Link>)}</div>}
      <Card>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6" role="search">
          {cat && <input type="hidden" name="cat" value={cat} />}{sp.fav && <input type="hidden" name="fav" value={sp.fav} />}
          <Input name="q" defaultValue={sp.q} placeholder="Nome da receita" aria-label="Nome da receita" className="lg:col-span-2" />
          <Input name="ing" defaultValue={sp.ing} placeholder="Ingrediente (ex.: aveia)" aria-label="Ingrediente" />
          <Input name="kcal" type="number" min={0} defaultValue={sp.kcal} placeholder="Máx. kcal/porção" aria-label="Calorias máximas por porção" />
          <Input name="prot" type="number" min={0} defaultValue={sp.prot} placeholder="Mín. proteína (g)" aria-label="Proteína mínima" />
          <Input name="min" type="number" min={0} defaultValue={sp.min} placeholder="Máx. minutos" aria-label="Tempo máximo de preparo" />
          <div className="flex gap-2 sm:col-span-2 lg:col-span-6"><Button type="submit" size="sm">Filtrar</Button><Link href="/recipes" className="inline-flex h-9 items-center px-3 text-sm text-muted underline">Limpar</Link></div>
        </form>
      </Card>
      {recipes.length === 0 ? (
        <EmptyState title={total === 0 ? "Ainda não há receitas publicadas" : "Nenhuma receita com esses filtros"} description={total === 0 ? "As receitas passam por um pipeline de validação nutricional antes de aparecer aqui." : "Relaxe algum filtro para ver mais opções."} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{recipes.map((r) => <RecipeCard key={r.id} r={r} favorite={favIds.includes(r.id)} />)}</div>
      )}
    </div>
  );
}
