"use client";

import { useMemo, useState, useTransition } from "react";
import { MEAL_SLOTS, type Macros, type MealSlot, type NutrientsPer100g, type NutritionGoals } from "@/modules/nutrition/types";
import { gramsToFillRemaining, scaleNutrients, shareOfGoals, simulatePortions } from "@/modules/nutrition/portions";
import { addFoodEntry } from "@/modules/nutrition/diary-actions";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Form";
import { EstimateBadge, Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/Progress";

const defaultMeal = (): MealSlot => { const h = new Date().getHours(); return h < 10 ? "breakfast" : h < 12 ? "morning_snack" : h < 15 ? "lunch" : h < 18 ? "afternoon_snack" : h < 22 ? "dinner" : "supper"; };
const pct = (n: number | null) => (n == null ? "—" : `${n}%`);

export function PortionSimulator({ foodId, per100, unit, servingG, goals, consumed, today, extra, initialMeal }: {
  initialMeal?: MealSlot; foodId: string; per100: NutrientsPer100g; unit: "g" | "ml"; servingG: number | null; goals: NutritionGoals | null; consumed: Macros; today: string; extra?: React.ReactNode;
}) {
  const [grams, setGrams] = useState(servingG ?? 100);
  const [meal, setMeal] = useState<MealSlot>(initialMeal ?? defaultMeal);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const current = useMemo(() => scaleNutrients(per100, grams > 0 ? grams : 0), [per100, grams]);
  const share = shareOfGoals(current.macros, goals);
  const presets = useMemo(() => {
    const list = [{ grams: 30, label: `30 ${unit}` }, { grams: 50, label: `50 ${unit}` }, { grams: 80, label: `80 ${unit}` }, { grams: 100, label: `100 ${unit}` }, { grams: 150, label: `150 ${unit}` }];
    if (servingG) list.push({ grams: servingG, label: `1 porção (${servingG} ${unit})` });
    return list.sort((a, b) => a.grams - b.grams);
  }, [servingG, unit]);
  const scenarios = useMemo(() => simulatePortions(per100, presets, goals, consumed), [per100, presets, goals, consumed]);
  const fill = gramsToFillRemaining(per100, goals, consumed, 1);

  function add(status: "consumed" | "planned") {
    setMsg(null);
    start(async () => {
      const r = await addFoodEntry({ foodId, grams, meal, date: today, status });
      setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: status === "consumed" ? "Adicionado ao diário." : "Adicionado ao planejamento." });
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Quantidade ({unit})</span>
          <Input type="number" inputMode="decimal" min={1} max={5000} step="any" value={grams || ""} onChange={(e) => setGrams(Number(e.target.value))} className="w-36" />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button key={p.label} type="button" onClick={() => setGrams(p.grams)} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${grams === p.grams ? "border-transparent bg-brand text-ink" : "border-line text-muted hover:text-fg"}`}>{p.label}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["Calorias", current.macros.kcal, "kcal", share.kcal], ["Proteínas", current.macros.protein, "g", share.protein], ["Carboidratos", current.macros.carbs, "g", share.carbs], ["Gorduras", current.macros.fat, "g", share.fat]] as const).map(([l, v, u, s]) => (
          <div key={l} className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{l}</p>
            <p className="tnum mt-1 text-2xl font-black">{v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}<span className="ml-1 text-xs font-semibold text-muted">{u}</span></p>
            <p className="mt-0.5 text-[11px] text-muted">{goals ? `${pct(s)} da meta diária` : "sem meta definida"}</p>
            {goals && s != null && <ProgressBar value={s} max={100} className="mt-1.5 h-1" label={`${l} da meta`} />}
          </div>
        ))}
      </div>
      {current.missing.length > 0 && <Notice kind="warn">A fonte não informa: {current.missing.join(", ")}. Esses itens foram considerados 0 no cálculo.</Notice>}

      <div className="rounded-xl border border-line p-3">
        <div className="mb-2 flex items-center gap-2"><p className="text-sm font-bold">Simulação de cenários</p><EstimateBadge>Simulação, não prescrição</EstimateBadge></div>
        {goals ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-muted"><th className="pb-1.5">Porção</th><th className="pb-1.5 text-right">kcal</th><th className="pb-1.5 text-right">Prot.</th><th className="pb-1.5 text-right">% kcal do dia</th><th className="pb-1.5 text-right">Sobra no dia</th></tr></thead>
            <tbody className="divide-y divide-line">{scenarios.map((s) => (
              <tr key={s.label} className="cursor-pointer hover:bg-surface-2" onClick={() => setGrams(s.grams)}>
                <td className="py-1.5 font-medium">{s.label}</td><td className="tnum py-1.5 text-right">{s.macros.kcal}</td><td className="tnum py-1.5 text-right">{s.macros.protein}g</td>
                <td className="tnum py-1.5 text-right">{pct(s.share.kcal)}</td><td className={`tnum py-1.5 text-right ${s.remainingAfter && s.remainingAfter.kcal < 0 ? "text-danger" : ""}`}>{s.remainingAfter ? `${s.remainingAfter.kcal} kcal` : "—"}</td>
              </tr>))}</tbody>
          </table></div>
        ) : <p className="text-sm text-muted">Defina suas metas em Configurações para comparar cada porção com o seu dia.</p>}
        {fill != null && <p className="mt-2 text-xs text-muted">Conta simples: o saldo calórico que ainda resta hoje equivale a <span className="tnum font-bold text-fg">{fill} {unit}</span> deste alimento. Isso é aritmética, não uma recomendação de quanto comer.</p>}
        {goals?.source === "estimated" && <p className="mt-1 text-xs text-muted">Metas atuais são estimadas — se você tem acompanhamento nutricional, siga as orientações do profissional.</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="max-w-52" aria-label="Refeição">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select>
        <Button disabled={pending || !(grams > 0)} onClick={() => add("consumed")}>Registrar consumo</Button>
        <Button variant="secondary" disabled={pending || !(grams > 0)} onClick={() => add("planned")}>Planejar</Button>
        {extra}
      </div>
      {msg && <Notice kind={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
    </div>
  );
}
