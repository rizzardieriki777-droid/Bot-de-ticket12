import type { Metadata } from "next";
import Link from "next/link";
import { BarcodeLookup } from "@/components/food/BarcodeLookup";
import { FoodCard } from "@/components/food/FoodCard";
import { LinkButton } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { getUserContext } from "@/lib/context";
import { browseFoods, countPublicFoods, FOOD_CATEGORIES, searchFoods } from "@/modules/foods/queries";

export const metadata: Metadata = { title: "Zennvy Food" };

export default async function FoodPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await getUserContext();
  const q = (sp.q ?? "").trim();
  const cat = FOOD_CATEGORIES.includes(sp.cat ?? "") ? sp.cat! : null;
  const [results, browse, total] = await Promise.all([
    q ? searchFoods(supabase, q, { category: cat }) : Promise.resolve([]),
    q ? Promise.resolve([]) : browseFoods(supabase, cat, 24),
    countPublicFoods(supabase),
  ]);
  const list = q ? results : browse;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Zennvy Food" subtitle={total > 0 ? `${total.toLocaleString("pt-BR")} produtos no catálogo, com fonte e data de atualização em cada um.` : "Biblioteca nutricional pesquisável por nome, marca ou código de barras."}
        action={<LinkButton href="/food/new" variant="secondary" size="sm">Cadastrar produto</LinkButton>}
      />
      <Card className="space-y-4">
        <form className="flex gap-2" role="search">
          <Input name="q" defaultValue={q} placeholder="Buscar por nome ou marca (ex.: aveia, Nestlé)" aria-label="Buscar alimento" />
          {cat && <input type="hidden" name="cat" value={cat} />}
          <Button type="submit">Buscar</Button>
        </form>
        <BarcodeLookup />
        <div className="flex flex-wrap gap-1.5">
          <Link href={q ? `/food?q=${encodeURIComponent(q)}` : "/food"} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${!cat ? "border-transparent bg-brand text-ink" : "border-line text-muted"}`}>Todas</Link>
          {FOOD_CATEGORIES.map((c) => (
            <Link key={c} href={`/food?${new URLSearchParams({ ...(q ? { q } : {}), cat: c })}`} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${cat === c ? "border-transparent bg-brand text-ink" : "border-line text-muted hover:text-fg"}`}>{c}</Link>
          ))}
        </div>
      </Card>

      <section>
        <SectionTitle>{q ? `Resultados para “${q}”` : "Em destaque"}</SectionTitle>
        {list.length === 0 ? (
          <EmptyState
            title={q ? "Nada encontrado" : total === 0 ? "O catálogo ainda está vazio" : "Sem itens nesta categoria"}
            description={q ? "Tente outro termo, busque pelo código de barras ou cadastre o produto a partir da embalagem." : total === 0 ? "Os produtos são importados de fontes públicas (Open Food Facts). Peça ao administrador para executar a importação, ou cadastre seus próprios alimentos." : undefined}
            action={<LinkButton href="/food/new" size="sm">Cadastrar produto</LinkButton>}
          />
        ) : (
          <div className="grid gap-2 md:grid-cols-2">{list.map((f) => <FoodCard key={f.id} food={f} />)}</div>
        )}
      </section>
      <p className="text-xs text-muted">Dados de produtos: Open Food Facts (ODbL) e cadastros de usuários. Podem conter erros — confira a embalagem.</p>
    </div>
  );
}
