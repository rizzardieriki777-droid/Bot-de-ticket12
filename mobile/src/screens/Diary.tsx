import { useLiveQuery } from "dexie-react-hooks";
import { Apple, Check, Coffee, Cookie, Moon, Plus, Soup, Star, Trash2, UtensilsCrossed } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Field, Input, Select } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/Progress";
import { MacroDonut } from "@/components/charts/MacroDonut";
import { CountUp } from "@/components/ui/CountUp";
import { IconTile } from "../ui";
import { addDays } from "@/lib/dates";
import { scaleNutrients, sumMacros } from "@/modules/nutrition/portions";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import { nutrientsOf } from "@/modules/foods/types";
import { db, localDate, type Entry } from "../db";
import { consumed, entryMacros } from "../lib/data";
import { searchFoods } from "../lib/search";
import { BarcodeBox } from "../components/BarcodeBox";
import { useEntries, useProfile } from "../lib/hooks";

function Row({ e }: { e: Entry }) {
  const [g, setG] = useState(e.grams != null ? String(e.grams) : "");
  const planned = e.status === "planned";
  async function regrams() {
    const n = Number(g.replace(",", ".")); if (!(n > 0) || n === e.grams) return;
    if (e.foodId) { const f = await db.foods.get(e.foodId); if (f) { const { macros } = scaleNutrients(nutrientsOf(f), n); await db.entries.update(e.id!, { grams: n, ...macros }); } }
  }
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 ${planned ? "opacity-70" : ""}`}>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{e.name}{e.isEstimate && <span className="ml-2 rounded-full border border-line px-1.5 py-0.5 text-[9px] font-bold uppercase text-muted">estimativa</span>}{planned && <span className="ml-2 rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-bold uppercase text-muted">planejado</span>}</p><p className="tnum text-xs text-muted">P {e.protein} · C {e.carbs} · G {e.fat}</p></div>
      {e.foodId && e.grams != null && <><input aria-label={`Gramas de ${e.name}`} inputMode="decimal" value={g} onChange={(x) => setG(x.target.value)} onBlur={regrams} className="tnum h-9 w-16 rounded-lg border border-line bg-surface-2 px-2 text-right text-sm" /><span className="text-xs text-muted">g</span></>}
      {e.servings != null && !e.foodId && <span className="text-xs text-muted">{e.servings} porç.</span>}
      <span className="tnum w-14 text-right text-sm font-bold">{Math.round(e.kcal)}<span className="ml-0.5 text-[10px] text-muted">kcal</span></span>
      {planned && <button aria-label="Marcar como consumido" onClick={() => db.entries.update(e.id!, { status: "consumed" })} className="rounded-lg p-1.5 text-muted hover:bg-brand hover:text-ink"><Check className="size-4" /></button>}
      <button aria-label={`Remover ${e.name}`} onClick={() => db.entries.delete(e.id!)} className="rounded-lg p-1.5 text-muted hover:text-danger"><Trash2 className="size-4" /></button>
    </li>
  );
}

const MEAL_ICON = { breakfast: [Coffee, "lime"], morning_snack: [Apple, "lav"], lunch: [UtensilsCrossed, "lime"], afternoon_snack: [Cookie, "lav"], dinner: [Soup, "lime"], supper: [Moon, "lav"] } as const;

export function Diary() {
  const [sp, setSp] = useSearchParams();
  const today = localDate();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.get("date") ?? "") && sp.get("date")! <= today ? sp.get("date")! : today;
  const entries = useEntries(date) ?? [];
  const profile = useProfile();
  const favs = useLiveQuery(() => db.favMeals.toArray(), []) ?? [];
  const [meal, setMeal] = useState<MealSlot>("lunch");
  const [msg, setMsg] = useState<string | null>(null);
  const goals = profile?.goals ?? null;
  const eaten = consumed(entries);
  const planned = sumMacros(entries.filter((e) => e.status === "planned").map(entryMacros));
  const remaining = goals ? Math.round(goals.kcal - eaten.kcal) : null;
  return (
    <div className="zv-stagger space-y-4">
      <header><h1 className="text-[28px] font-semibold leading-tight capitalize">{new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long" })}</h1><p className="mt-1 text-sm text-muted">{new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</p></header>
      <div className="flex gap-2 text-sm font-semibold"><button className="rounded-full border border-line px-4 py-2" onClick={() => setSp({ date: addDays(date, -1) })}>← Anterior</button>{date < today && <button className="rounded-full border border-line px-4 py-2" onClick={() => setSp({ date: addDays(date, 1) })}>Próximo →</button>}</div>
      <Card>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-4">{([["Proteínas", eaten.protein, "#bfa3fc"], ["Carboidratos", eaten.carbs, "#dcf04a"], ["Gorduras", eaten.fat, "#f9d4f4"]] as const).map(([l, v, c]) => (<div key={l} className="flex items-center gap-3 whitespace-nowrap"><span className="size-4 shrink-0 rounded-full" style={{ background: c }} aria-hidden /><span className="min-w-[98px] text-[15px] font-medium">{l}</span><span className="tnum text-[15px] font-medium">{Math.round(v)} g</span></div>))}</div>
          <MacroDonut size={140} thickness={26} segments={[{ label: "Proteínas", value: eaten.protein * 4, color: "#bfa3fc" }, { label: "Carboidratos", value: eaten.carbs * 4, color: "#dcf04a" }, { label: "Gorduras", value: eaten.fat * 9, color: "#f9d4f4" }]} center={<div><div className="tnum text-[26px] font-bold leading-none"><CountUp value={Math.round(eaten.kcal)} /></div><div className="text-sm">kcal</div></div>} />
        </div>
        {goals && <div className="mt-4"><ProgressBar value={eaten.kcal} max={goals.kcal} thick label="Meta de calorias" /></div>}
        <p className="mt-3 text-sm text-muted">{remaining != null ? (remaining >= 0 ? `Restam ${remaining} kcal da meta de ${goals!.kcal}` : `${-remaining} kcal acima da meta`) : "Defina metas em Perfil."}{planned.kcal > 0 && ` · Planejado: ${Math.round(planned.kcal)} kcal`}{goals?.source === "estimated" && " · metas estimadas"}</p>
      </Card>
      {MEAL_SLOTS.map((m) => { const es = entries.filter((e) => e.meal === m.id); const k = es.filter((e) => e.status === "consumed").reduce((a, e) => a + e.kcal, 0); return (
        <section key={m.id} className="rounded-[24px] bg-surface p-4 shadow-[var(--zv-shadow)]">
          <header className="mb-1 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><IconTile icon={MEAL_ICON[m.id][0]} tone={MEAL_ICON[m.id][1]} size={40} /><h3 className="font-bold">{m.label}</h3></div><div className="flex items-center gap-1"><span className="tnum mr-2 text-sm text-muted">{Math.round(k)} kcal</span>
            {es.length > 0 && <button aria-label="Salvar como favorita" className="rounded-lg p-1.5 text-muted hover:text-fg" onClick={async () => { const name = window.prompt(`Nome da refeição favorita (${m.label}):`, m.label); if (name) { await db.favMeals.add({ name, items: es.map(({ id: _i, date: _d, meal: _m, status: _s, createdAt: _c, ...rest }) => rest) }); setMsg("Salva nas favoritas."); } }}><Star className="size-4" /></button>}
            <Link to={`/diary/add?meal=${m.id}`} aria-label={`Adicionar a ${m.label}`} className="bg-brand grid size-9 place-items-center rounded-full text-ink active:scale-90 transition"><Plus className="size-4" /></Link></div></header>
          {es.length === 0 ? <p className="py-2 text-sm text-muted">Nada registrado.</p> : <ul className="divide-y divide-line">{es.map((e) => <Row key={e.id} e={e} />)}</ul>}
        </section>); })}
      <Card><SectionTitle>Refeições favoritas</SectionTitle>
        {favs.length === 0 ? <p className="text-sm text-muted">Use a estrela em uma refeição para salvá-la aqui.</p> : <div className="space-y-3"><Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-10" aria-label="Lançar em">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>Lançar em: {m.label}</option>)}</Select>
          <ul className="divide-y divide-line">{favs.map((f) => (<li key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span><b>{f.name}</b><span className="tnum ml-2 text-muted">{Math.round(f.items.reduce((a, i) => a + i.kcal, 0))} kcal</span></span><span className="flex gap-1"><Button size="sm" variant="secondary" onClick={async () => { await db.entries.bulkAdd(f.items.map((i) => ({ ...i, date, meal, status: "consumed" as const, createdAt: Date.now() }))); setMsg("Adicionado."); }}>Adicionar</Button><button aria-label="Remover" onClick={() => db.favMeals.delete(f.id!)} className="p-1.5 text-muted hover:text-danger"><Trash2 className="size-4" /></button></span></li>))}</ul></div>}
        {msg && <Notice className="mt-2">{msg}</Notice>}
      </Card>
      <Notice>Itens “estimativa” foram informados manualmente, vêm de análise por IA ou têm dados incompletos na fonte.</Notice>
    </div>
  );
}

export function DiaryAdd() {
  const [sp] = useSearchParams();
  const meal = (MEAL_SLOTS.find((m) => m.id === sp.get("meal"))?.id ?? "lunch") as MealSlot;
  const [q, setQ] = useState(""); const [res, setRes] = useState<Awaited<ReturnType<typeof searchFoods>>>([]);
  const [f, setF] = useState({ name: "", kcal: "", p: "", c: "", g: "", meal });
  const [ok, setOk] = useState(false);
  const n = (s: string) => { const x = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(x) ? x : 0; };
  return (
    <div className="space-y-4">
      <Link to="/diary" className="text-sm text-muted underline">← Diário</Link>
      <PageHeader title={`Adicionar: ${MEAL_SLOTS.find((m) => m.id === meal)!.label}`} />
      <Card className="space-y-3"><form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); setRes(await searchFoods(q)); }}><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar no Zennvy Food" aria-label="Buscar" /><Button type="submit">Buscar</Button></form>
        <BarcodeBox meal={meal} />
        {res.length > 0 && <ul className="divide-y divide-line">{res.map((x) => <li key={x.id}><Link to={`/food/${x.id}?meal=${meal}`} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><span className="block truncate font-semibold">{x.name}</span><span className="block truncate text-xs text-muted">{x.brand}</span></span><span className="tnum text-sm font-bold">{x.kcal_100g != null ? Math.round(x.kcal_100g) : "—"} <span className="text-[10px] text-muted">kcal/100{x.per_unit}</span></span></Link></li>)}</ul>}
      </Card>
      <div className="grid gap-3 sm:grid-cols-2"><Link to="/recipes" className="rounded-card border border-line bg-surface p-4 font-semibold">Lançar uma receita →</Link><Link to="/ai" className="rounded-card border border-line bg-surface p-4 font-semibold">Analisar refeição por foto →<span className="block text-xs font-normal text-muted">Zennvy AI (estimativa)</span></Link></div>
      <Card><SectionTitle>Lançamento rápido</SectionTitle><p className="mb-3 text-sm text-muted">Valores informados por você; ficam marcados como estimativa.</p>
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!f.name.trim() || !(n(f.kcal) >= 0)) return; await db.entries.add({ date: localDate(), meal: f.meal, status: "consumed", name: f.name.trim(), kcal: n(f.kcal), protein: n(f.p), carbs: n(f.c), fat: n(f.g), fiber: 0, isEstimate: true, createdAt: Date.now() }); setF({ ...f, name: "", kcal: "", p: "", c: "", g: "" }); setOk(true); }}>
          <Field label="Nome" htmlFor="qn"><Input id="qn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <div className="grid grid-cols-4 gap-2"><Field label="kcal" htmlFor="qk"><Input id="qk" inputMode="decimal" value={f.kcal} onChange={(e) => setF({ ...f, kcal: e.target.value })} required /></Field><Field label="Prot." htmlFor="qp"><Input id="qp" inputMode="decimal" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /></Field><Field label="Carbo" htmlFor="qc"><Input id="qc" inputMode="decimal" value={f.c} onChange={(e) => setF({ ...f, c: e.target.value })} /></Field><Field label="Gord." htmlFor="qg"><Input id="qg" inputMode="decimal" value={f.g} onChange={(e) => setF({ ...f, g: e.target.value })} /></Field></div>
          <Button type="submit">Registrar</Button>{ok && <Notice kind="ok">Registrado.</Notice>}</form></Card>
      {res.length === 0 && q && <EmptyState title="Use Buscar para ver resultados" />}
    </div>
  );
}
