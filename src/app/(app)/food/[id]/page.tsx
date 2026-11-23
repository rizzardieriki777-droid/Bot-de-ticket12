import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CorrectionForm } from "@/components/food/CorrectionForm";
import { PortionSimulator } from "@/components/food/PortionSimulator";
import { Card, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { getTodayConsumed, getUserContext } from "@/lib/context";
import { getFood } from "@/modules/foods/queries";
import { MEAL_SLOTS } from "@/modules/nutrition/types";
import { CONFIDENCE_LABEL, SOURCE_LABEL, nutrientsOf } from "@/modules/foods/types";

export const metadata: Metadata = { title: "Alimento" };

const f1 = (v: number | null, d = 1) => (v == null ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: d }));

export default async function FoodDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ meal?: string }> }) {
  const { id } = await params;
  const mealParam = (await searchParams).meal;
  const initialMeal = MEAL_SLOTS.find((m) => m.id === mealParam)?.id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user, today, goals } = await getUserContext();
  const food = await getFood(supabase, id);
  if (!food) notFound();
  const consumed = await getTodayConsumed(supabase, user.id, today);
  const n = nutrientsOf(food);
  const u = food.per_unit;
  const serving = food.serving_size_g != null ? Number(food.serving_size_g) : null;
  const perServing = (v: number | null) => (v == null || !serving ? "—" : f1((Number(v) * serving) / 100));
  const rows: [string, number | null, string][] = [
    ["Calorias", n.kcal, "kcal"], ["Proteínas", n.protein, "g"], ["Carboidratos", n.carbs, "g"], ["— Açúcares", n.sugars, "g"],
    ["Gorduras totais", n.fat, "g"], ["— Saturadas", n.saturatedFat, "g"], ["Fibras", n.fiber, "g"], ["Sódio", n.sodium, "mg"],
  ];

  return (
    <div className="space-y-6">
      <Link href="/food" className="text-sm text-muted underline">← Zennvy Food</Link>
      <PageHeader title={food.name} subtitle={[food.brand, food.category, food.barcode && `EAN ${food.barcode}`].filter(Boolean).join(" · ")} />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          {food.image_url && /^https:\/\/(images|static)\.openfoodfacts\.org\//.test(food.image_url) && (
            <Card className="relative aspect-square overflow-hidden bg-white p-0"><Image src={food.image_url} alt={`Embalagem de ${food.name}`} fill sizes="(min-width:1024px) 30vw, 100vw" className="object-contain p-4" /></Card>
          )}
          <Card>
            <SectionTitle>Tabela nutricional</SectionTitle>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[11px] uppercase tracking-wider text-muted"><th className="pb-2" /><th className="pb-2 text-right">100 {u}</th>{serving && <th className="pb-2 text-right">Porção {serving} {u}</th>}</tr></thead>
              <tbody className="divide-y divide-line">{rows.map(([l, v, un]) => (
                <tr key={l}><td className="py-1.5 font-medium">{l}</td><td className="tnum py-1.5 text-right">{f1(v)} <span className="text-muted">{un}</span></td>{serving && <td className="tnum py-1.5 text-right">{perServing(v)} <span className="text-muted">{un}</span></td>}</tr>
              ))}</tbody>
            </table>
            {food.serving_description && <p className="mt-2 text-xs text-muted">Porção na embalagem: {food.serving_description}</p>}
            {u === "ml" && <p className="mt-1 text-xs text-muted">Valores por 100 ml (bebida).</p>}
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-3">
          <Card>
            <SectionTitle>Quanto você vai consumir?</SectionTitle>
            <PortionSimulator foodId={food.id} per100={n} unit={u} servingG={serving} goals={goals} consumed={consumed} today={today} initialMeal={initialMeal} />
          </Card>
          {food.ingredients_text && <Card><SectionTitle>Ingredientes</SectionTitle><p className="text-sm leading-relaxed text-muted">{food.ingredients_text}</p></Card>}
          <Card>
            <SectionTitle>Origem dos dados</SectionTitle>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted">Fonte</dt><dd>{food.source_url ? <a href={food.source_url} target="_blank" rel="noopener noreferrer" className="underline">{SOURCE_LABEL[food.source]}</a> : SOURCE_LABEL[food.source]}</dd>
              <dt className="text-muted">Confiabilidade</dt><dd>{CONFIDENCE_LABEL[food.confidence]}</dd>
              {food.source_updated_at && <><dt className="text-muted">Atualizado na fonte</dt><dd>{new Date(food.source_updated_at).toLocaleDateString("pt-BR")}</dd></>}
              <dt className="text-muted">Importado em</dt><dd>{new Date(food.last_updated_at).toLocaleDateString("pt-BR")}</dd>
              {food.license && <><dt className="text-muted">Licença</dt><dd>{food.license}</dd></>}
            </dl>
            {food.confidence !== "verified" && <Notice className="mt-3">Dados de base colaborativa. Confira sempre a embalagem do produto que você tem em mãos.</Notice>}
            <div className="mt-3"><CorrectionForm foodId={food.id} /></div>
          </Card>
        </div>
      </div>
    </div>
  );
}
