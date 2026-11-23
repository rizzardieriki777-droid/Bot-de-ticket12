"use client";

import { Heart } from "lucide-react";
import { useState, useTransition } from "react";
import { toggleFavorite } from "@/modules/recipes/actions";
import { scaleHousehold } from "@/modules/recipes/scale";
import { scaleServings } from "@/modules/nutrition/portions";
import { addRecipeEntry } from "@/modules/nutrition/diary-actions";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import type { Recipe } from "@/modules/recipes/types";
import { Button } from "@/components/ui/Button";
import { Card, SectionTitle } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Form";
import { EstimateBadge, Notice } from "@/components/ui/Notice";

const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function RecipeView({ recipe, favorite: fav0, today, extra }: { recipe: Recipe; favorite: boolean; today: string; extra?: React.ReactNode }) {
  const [servings, setServings] = useState(recipe.servings);
  const [fav, setFav] = useState(fav0);
  const [meal, setMeal] = useState<MealSlot>("lunch");
  const [eat, setEat] = useState(1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const factor = servings / recipe.servings;
  const p = { kcal: Math.round(Number(recipe.kcal_serving)), protein: Number(recipe.protein_g), carbs: Number(recipe.carbs_g), fat: Number(recipe.fat_g), fiber: Number(recipe.fiber_g) };

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <div className="mb-3 flex items-center justify-between"><SectionTitle>Por porção</SectionTitle><EstimateBadge>Calculado a partir do catálogo</EstimateBadge></div>
          <p className="tnum text-5xl font-black">{p.kcal}<span className="ml-1 text-lg font-semibold text-muted">kcal</span></p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            {([["Proteínas", p.protein], ["Carboidratos", p.carbs], ["Gorduras", p.fat], ["Fibras", p.fiber]] as const).map(([l, v]) => (
              <div key={l} className="rounded-xl bg-surface-2 p-3"><dt className="text-[11px] font-bold uppercase tracking-wider text-muted">{l}</dt><dd className="tnum mt-1 text-xl font-black">{n1(v)} <span className="text-xs text-muted">g</span></dd></div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted">Receita rende {recipe.servings} porç{recipe.servings > 1 ? "ões" : "ão"}. Total da receita: {Math.round(p.kcal * recipe.servings)} kcal.</p>
        </Card>
        <Card className="space-y-3">
          <SectionTitle>Registrar no diário</SectionTitle>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm font-semibold">Porções <Input type="number" min={0.25} max={20} step={0.25} value={eat} onChange={(e) => setEat(Number(e.target.value))} className="h-10 w-24" /></label>
            <Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-10 max-w-48" aria-label="Refeição">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending || !(eat > 0)} onClick={() => start(async () => { const r = await addRecipeEntry({ recipeId: recipe.id, servings: eat, meal, date: today }); setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: `Registrado: ${Math.round(p.kcal * eat)} kcal.` }); })}>Registrar consumo</Button>
            <Button variant="secondary" disabled={pending} onClick={() => start(async () => { const next = !fav; setFav(next); const r = await toggleFavorite(recipe.id, next); if (r.error) { setFav(!next); setMsg({ ok: false, text: r.error }); } })}>
              <Heart className={`size-4 ${fav ? "fill-current" : ""}`} aria-hidden />{fav ? "Favorita" : "Favoritar"}
            </Button>
            {extra}
          </div>
          {msg && <Notice kind={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
        </Card>
      </div>

      <div className="space-y-4 lg:col-span-3">
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <SectionTitle>Ingredientes</SectionTitle>
            <div className="flex items-center gap-2 text-sm">
              <button aria-label="Menos uma porção" className="grid size-8 place-items-center rounded-full border border-line font-bold" onClick={() => setServings((s) => Math.max(1, s - 1))}>−</button>
              <span className="tnum min-w-20 text-center font-bold">{servings} porç{servings > 1 ? "ões" : "ão"}</span>
              <button aria-label="Mais uma porção" className="grid size-8 place-items-center rounded-full border border-line font-bold" onClick={() => setServings((s) => Math.min(100, s + 1))}>+</button>
            </div>
          </div>
          <ul className="divide-y divide-line text-sm">
            {recipe.ingredients.map((i) => (
              <li key={i.name} className="flex items-baseline justify-between gap-4 py-2.5">
                <span className="font-medium">{i.name}</span>
                <span className="text-right"><span className="tnum font-bold">{n1(scaleServings(i.grams, 1, factor))} g</span>{i.household && <span className="block text-xs text-muted">{scaleHousehold(i.household, factor)}</span>}</span>
              </li>
            ))}
          </ul>
          {servings !== recipe.servings && <p className="mt-2 text-xs text-muted">Quantidades ajustadas de {recipe.servings} para {servings} porções. Valor por porção não muda.</p>}
        </Card>
        <Card>
          <SectionTitle>Modo de preparo</SectionTitle>
          <ol className="space-y-3">
            {recipe.steps.map((s, i) => (<li key={i} className="flex gap-3 text-sm leading-relaxed"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-black text-ink">{i + 1}</span><span>{s}</span></li>))}
          </ol>
        </Card>
        <p className="text-xs text-muted">Fonte da receita: {recipe.source_url ? <a className="underline" href={recipe.source_url} target="_blank" rel="noopener noreferrer">{recipe.source_name}</a> : recipe.source_name}{recipe.license ? ` · ${recipe.license}` : ""}. Líquidos calculados com densidade ≈ 1 g/ml.</p>
      </div>
    </div>
  );
}
