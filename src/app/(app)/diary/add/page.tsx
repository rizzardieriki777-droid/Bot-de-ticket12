import type { Metadata } from "next";
import Link from "next/link";
import { BarcodeLookup } from "@/components/food/BarcodeLookup";
import { Button } from "@/components/ui/Button";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Field, Input, Select } from "@/components/ui/Form";
import { getUserContext } from "@/lib/context";
import { searchFoods } from "@/modules/foods/queries";
import { addCustomEntry } from "@/modules/nutrition/diary-actions";
import { MEAL_SLOTS } from "@/modules/nutrition/types";

export const metadata: Metadata = { title: "Adicionar ao diário" };

export default async function DiaryAdd({ searchParams }: { searchParams: Promise<{ meal?: string; q?: string }> }) {
  const sp = await searchParams;
  const { supabase, today } = await getUserContext();
  const meal = MEAL_SLOTS.find((m) => m.id === sp.meal)?.id ?? "lunch";
  const q = (sp.q ?? "").trim();
  const results = q ? await searchFoods(supabase, q, { limit: 20 }) : [];

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/diary" className="text-sm text-muted underline">← Diário</Link>
      <PageHeader title={`Adicionar: ${MEAL_SLOTS.find((m) => m.id === meal)!.label}`} />
      <Card className="space-y-4">
        <form className="flex gap-2" role="search"><input type="hidden" name="meal" value={meal} /><Input name="q" defaultValue={q} placeholder="Buscar no Zennvy Food" aria-label="Buscar alimento" /><Button type="submit">Buscar</Button></form>
        <BarcodeLookup />
        {q && (results.length ? (
          <ul className="divide-y divide-line">{results.map((f) => (
            <li key={f.id}><Link href={`/food/${f.id}?meal=${meal}`} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><span className="block truncate font-semibold">{f.name}</span><span className="block truncate text-xs text-muted">{f.brand}</span></span><span className="tnum text-sm font-black">{f.kcal_100g != null ? Math.round(Number(f.kcal_100g)) : "—"} <span className="text-[10px] text-muted">kcal/100{f.per_unit}</span></span></Link></li>
          ))}</ul>
        ) : <EmptyState title="Nada encontrado" description="Tente outro termo ou use o lançamento rápido abaixo." />)}
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/recipes" className="rounded-card border border-line bg-surface p-5 font-semibold hover:border-fg/30">Lançar uma receita →<span className="mt-1 block text-xs font-normal text-muted">Zennvy Recipes com nutrição por porção.</span></Link>
        <Link href="/ai" className="rounded-card border border-line bg-surface p-5 font-semibold hover:border-fg/30">Analisar refeição por foto →<span className="mt-1 block text-xs font-normal text-muted">Zennvy AI estima macros (sempre como estimativa).</span></Link>
      </div>
      <Card>
        <SectionTitle>Lançamento rápido</SectionTitle>
        <p className="mb-3 text-sm text-muted">Para algo que não está no catálogo. Os valores são informados por você e ficam marcados como estimativa.</p>
        <ActionForm action={addCustomEntry} submit="Registrar" resetOnSuccess>
          <input type="hidden" name="date" value={today} />
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Nome" htmlFor="name"><Input id="name" name="name" required /></Field>
            <Field label="Refeição" htmlFor="meal"><Select id="meal" name="meal" defaultValue={meal}>{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></Field></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="kcal" htmlFor="kcal"><Input id="kcal" name="kcal" inputMode="decimal" required /></Field><Field label="Prot. (g)" htmlFor="protein"><Input id="protein" name="protein" inputMode="decimal" /></Field>
            <Field label="Carbo (g)" htmlFor="carbs"><Input id="carbs" name="carbs" inputMode="decimal" /></Field><Field label="Gord. (g)" htmlFor="fat"><Input id="fat" name="fat" inputMode="decimal" /></Field>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
