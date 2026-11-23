"use client";

import { Check, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { removeEntry, saveFavoriteMeal, setEntryStatus, updateEntryGrams } from "@/modules/nutrition/diary-actions";
import type { FoodEntryRow } from "@/modules/stats/queries";
import { Notice } from "@/components/ui/Notice";

export interface MealView { id: string; label: string; entries: FoodEntryRow[] }

function EntryRow({ e }: { e: FoodEntryRow }) {
  const [pending, start] = useTransition();
  const [grams, setGrams] = useState(e.grams != null ? String(e.grams) : "");
  const planned = e.status === "planned";
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 ${planned ? "opacity-70" : ""}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{e.name}{e.is_estimate && <span className="ml-2 rounded-full border border-line px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted">estimativa</span>}{planned && <span className="ml-2 rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted">planejado</span>}</p>
        <p className="tnum text-xs text-muted">P {Number(e.protein_g)} · C {Number(e.carbs_g)} · G {Number(e.fat_g)}</p>
      </div>
      {e.food_id && e.grams != null && (
        <input
          aria-label={`Gramas de ${e.name}`} inputMode="decimal" value={grams} disabled={pending}
          onChange={(ev) => setGrams(ev.target.value)}
          onBlur={() => { const g = Number(grams.replace(",", ".")); if (g > 0 && g !== Number(e.grams)) start(async () => { await updateEntryGrams(e.id, g); }); }}
          className="tnum h-9 w-20 rounded-lg border border-line bg-surface-2 px-2 text-right text-sm"
        />
      )}
      {e.food_id && e.grams != null && <span className="text-xs text-muted">g</span>}
      {e.servings != null && !e.food_id && <span className="text-xs text-muted">{Number(e.servings)} porç.</span>}
      <span className="tnum w-16 text-right text-sm font-black">{Math.round(Number(e.kcal))}<span className="ml-0.5 text-[10px] font-semibold text-muted">kcal</span></span>
      {planned && <button aria-label="Marcar como consumido" disabled={pending} onClick={() => start(async () => { await setEntryStatus(e.id, "consumed"); })} className="rounded-lg p-1.5 text-muted hover:bg-brand hover:text-ink"><Check className="size-4" /></button>}
      <button aria-label={`Remover ${e.name}`} disabled={pending} onClick={() => start(async () => { await removeEntry(e.id); })} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-danger"><Trash2 className="size-4" /></button>
    </li>
  );
}

export function DiaryMeal({ meal }: { meal: MealView }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const eaten = meal.entries.filter((e) => e.status === "consumed").reduce((a, e) => a + Number(e.kcal), 0);
  const planned = meal.entries.filter((e) => e.status === "planned").reduce((a, e) => a + Number(e.kcal), 0);
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <header className="mb-1 flex items-center justify-between gap-3">
        <h3 className="font-black">{meal.label}</h3>
        <div className="flex items-center gap-1">
          <span className="tnum mr-2 text-sm text-muted">{Math.round(eaten)} kcal{planned > 0 && <span className="ml-1 text-xs">(+{Math.round(planned)} plan.)</span>}</span>
          {meal.entries.length > 0 && (
            <button aria-label={`Salvar ${meal.label} como favorita`} disabled={pending} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg"
              onClick={() => { const name = window.prompt(`Nome da refeição favorita (${meal.label}):`, meal.label); if (name) start(async () => { const r = await saveFavoriteMeal(name, meal.entries.map((e) => e.id)); setMsg(r.error ?? "Salva nas favoritas."); }); }}><Star className="size-4" /></button>
          )}
          <Link href={`/diary/add?meal=${meal.id}`} aria-label={`Adicionar a ${meal.label}`} className="grid size-8 place-items-center rounded-full bg-brand text-ink"><Plus className="size-4" /></Link>
        </div>
      </header>
      {meal.entries.length === 0 ? <p className="py-2 text-sm text-muted">Nada registrado.</p> : <ul className="divide-y divide-line">{meal.entries.map((e) => <EntryRow key={e.id} e={e} />)}</ul>}
      {msg && <Notice className="mt-2">{msg}</Notice>}
    </section>
  );
}
