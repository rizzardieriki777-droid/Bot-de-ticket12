"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { addFavoriteMeal, removeFavoriteMeal } from "@/modules/nutrition/diary-actions";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

export function FavoriteMeals({ favorites, date }: { favorites: { id: string; name: string; kcal: number }[]; date: string }) {
  const [meal, setMeal] = useState<MealSlot>("lunch");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!favorites.length) return <p className="text-sm text-muted">Use a estrela em uma refeição para salvá-la aqui e relançar com um toque.</p>;
  return (
    <div className="space-y-3">
      <Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-10 max-w-52" aria-label="Lançar em">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>Lançar em: {m.label}</option>)}</Select>
      <ul className="divide-y divide-line">
        {favorites.map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span><span className="font-semibold">{f.name}</span><span className="tnum ml-2 text-muted">{f.kcal} kcal</span></span>
            <span className="flex items-center gap-1">
              <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { const r = await addFavoriteMeal(f.id, meal, date); setMsg(r.error ?? "Adicionado ao diário."); })}>Adicionar</Button>
              <button aria-label={`Remover ${f.name}`} disabled={pending} onClick={() => start(async () => { await removeFavoriteMeal(f.id); })} className="rounded-lg p-1.5 text-muted hover:text-danger"><Trash2 className="size-4" /></button>
            </span>
          </li>
        ))}
      </ul>
      {msg && <Notice>{msg}</Notice>}
    </div>
  );
}
