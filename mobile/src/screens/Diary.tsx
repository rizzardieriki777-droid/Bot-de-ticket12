import { useLiveQuery } from "dexie-react-hooks";
import { Apple, BookOpen, Camera, Check, ChevronLeft, ChevronRight, Coffee, Cookie, Moon, Plus, Soup, Star, Trash2, UtensilsCrossed } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../ds/Button";
import { Card, EmptyState, Eyebrow, PageHeader, SectionTitle } from "../ds/Card";
import { Field, Input, Select } from "../ds/Form";
import { EstimateBadge, Notice } from "../ds/Notice";
import { MacroLine, ProgressBar } from "../ds/Progress";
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
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{e.name}{e.isEstimate && <span className="ml-2"><EstimateBadge /></span>}{planned && <span className="ml-2"><EstimateBadge>planejado</EstimateBadge></span>}</p><p className="tnum text-xs text-muted">P {e.protein} · C {e.carbs} · G {e.fat}</p></div>
      {e.foodId && e.grams != null && <><input aria-label={`Gramas de ${e.name}`} inputMode="decimal" value={g} onChange={(x) => setG(x.target.value)} onBlur={regrams} className="tnum h-9 w-16 rounded-[10px] border border-transparent bg-surface-2 px-2 text-right text-sm outline-none focus:border-line-strong" /><span className="text-xs text-muted">g</span></>}
      {e.servings != null && !e.foodId && <span className="text-xs text-muted">{e.servings} porç.</span>}
      <span className="tnum w-14 text-right text-sm font-bold">{Math.round(e.kcal)}<span className="ml-0.5 text-[10px] text-muted">kcal</span></span>
      {planned && <button aria-label="Marcar como consumido" onClick={() => db.entries.update(e.id!, { status: "consumed" })} className="zv-press grid size-8 place-items-center rounded-[10px] text-muted hover:bg-lime hover:text-ink"><Check className="size-4" /></button>}
      <button aria-label={`Remover ${e.name}`} onClick={() => db.entries.delete(e.id!)} className="zv-press grid size-8 place-items-center rounded-[10px] text-faint hover:text-danger"><Trash2 className="size-4" /></button>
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
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow color="var(--d-food)" className="mb-2">Diário alimentar</Eyebrow>
          <h1 className="t-display text-[30px] capitalize">{date === today ? "Hoje" : new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long" })}</h1>
          <p className="mt-1.5 text-[14px] text-muted">{new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: date === today ? "long" : undefined, day: "numeric", month: "long" })}</p>
        </div>
        <div className="flex gap-1.5">
          <button aria-label="Dia anterior" className="zv-press grid size-10 place-items-center rounded-[12px] border border-line bg-surface" onClick={() => setSp({ date: addDays(date, -1) })}><ChevronLeft className="size-[18px]" strokeWidth={2} /></button>
          <button aria-label="Próximo dia" disabled={date >= today} className="zv-press grid size-10 place-items-center rounded-[12px] border border-line bg-surface disabled:opacity-30" onClick={() => setSp({ date: addDays(date, 1) })}><ChevronRight className="size-[18px]" strokeWidth={2} /></button>
        </div>
      </header>
      <Card tone="pink">
        <div className="flex items-end justify-between gap-3">
          <div><p className="text-[12px] font-medium text-muted">Consumido</p><p className="t-num mt-1.5 text-[40px]"><CountUp value={Math.round(eaten.kcal)} /><span className="t-unit ml-1 text-[13px]">{goals ? `/ ${goals.kcal.toLocaleString("pt-BR")} kcal` : "kcal"}</span></p></div>
          {remaining != null && <p className={`pb-1 text-right text-[12px] ${remaining < 0 ? "text-food" : "text-muted"}`}><b className="t-num block text-[18px] text-fg">{Math.abs(remaining).toLocaleString("pt-BR")}</b>{remaining >= 0 ? "restantes" : "acima da meta"}</p>}
        </div>
        {goals && <ProgressBar value={eaten.kcal} max={goals.kcal} thick accent="var(--d-food)" className="mt-3" label="Meta de calorias" />}
        <div className="mt-5 space-y-3">
          <MacroLine label="Proteínas" grams={eaten.protein} goal={goals?.protein} color="var(--d-body)" />
          <MacroLine label="Carboidratos" grams={eaten.carbs} goal={goals?.carbs} color="var(--d-energy)" />
          <MacroLine label="Gorduras" grams={eaten.fat} goal={goals?.fat} color="var(--d-food)" />
        </div>
        <p className="mt-4 text-[12px] text-muted">{goals ? "" : "Defina metas em Perfil. "}{planned.kcal > 0 && `Planejado: ${Math.round(planned.kcal)} kcal. `}{goals?.source === "estimated" && "Metas estimadas."}</p>
      </Card>
      {MEAL_SLOTS.map((m) => { const es = entries.filter((e) => e.meal === m.id); const k = es.filter((e) => e.status === "consumed").reduce((a, e) => a + e.kcal, 0); return (
        <section key={m.id} className="zv-card p-4">
          <header className="mb-1 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><IconTile icon={MEAL_ICON[m.id][0]} tone={es.length ? "pink" : "dark"} size={38} /><h3 className="text-[15px] font-semibold">{m.label}</h3></div><div className="flex items-center gap-1"><span className="tnum mr-1.5 text-[13px] font-semibold">{Math.round(k)}<span className="ml-0.5 text-[10px] font-medium text-muted">kcal</span></span>
            {es.length > 0 && <button aria-label="Salvar como favorita" className="zv-press grid size-9 place-items-center rounded-[10px] text-muted hover:bg-surface-2 hover:text-fg" onClick={async () => { const name = window.prompt(`Nome da refeição favorita (${m.label}):`, m.label); if (name) { await db.favMeals.add({ name, items: es.map(({ id: _i, date: _d, meal: _m, status: _s, createdAt: _c, ...rest }) => rest) }); setMsg("Salva nas favoritas."); } }}><Star className="size-4" /></button>}
            <Link to={`/diary/add?meal=${m.id}`} aria-label={`Adicionar a ${m.label}`} className="zv-press grid size-9 place-items-center rounded-[10px] bg-lime text-ink"><Plus className="size-4" strokeWidth={2.2} /></Link></div></header>
          {es.length === 0 ? <p className="pl-[50px] pt-1 text-[13px] text-faint">Nada registrado.</p> : <ul className="zv-list mt-2 border-t border-line">{es.map((e) => <Row key={e.id} e={e} />)}</ul>}
        </section>); })}
      <Card><SectionTitle eyebrow="Atalhos">Refeições favoritas</SectionTitle>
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
      <PageHeader back={{ to: "/diary", label: "Diário" }} eyebrow="Adicionar" title={MEAL_SLOTS.find((m) => m.id === meal)!.label} />
      <Card className="space-y-3"><form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); setRes(await searchFoods(q)); }}><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar no Zennvy Food" aria-label="Buscar" /><Button type="submit">Buscar</Button></form>
        <BarcodeBox meal={meal} />
        {res.length > 0 && <ul className="divide-y divide-line">{res.map((x) => <li key={x.id}><Link to={`/food/${x.id}?meal=${meal}`} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><span className="block truncate font-semibold">{x.name}</span><span className="block truncate text-xs text-muted">{x.brand}</span></span><span className="tnum shrink-0 text-[13px] font-semibold">{x.kcal_100g != null ? Math.round(x.kcal_100g) : "—"} <span className="text-[10px] font-medium text-muted">kcal/100{x.per_unit}</span></span></Link></li>)}</ul>}
      </Card>
      <div className="grid grid-cols-2 gap-3"><Link to="/recipes" className="zv-card zv-press flex flex-col gap-3 p-4"><IconTile icon={BookOpen} tone="pink" size={36} /><span className="text-[14px] font-semibold leading-tight">Lançar uma receita</span></Link><Link to="/ai" className="zv-card zv-press flex flex-col gap-3 p-4"><IconTile icon={Camera} tone="lav" size={36} /><span className="text-[14px] font-semibold leading-tight">Refeição por foto<span className="mt-0.5 block text-[11.5px] font-normal text-muted">Zennvy AI · estimativa</span></span></Link></div>
      <Card><SectionTitle>Lançamento rápido</SectionTitle><p className="mb-3 text-sm text-muted">Valores informados por você; ficam marcados como estimativa.</p>
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!f.name.trim() || !(n(f.kcal) >= 0)) return; await db.entries.add({ date: localDate(), meal: f.meal, status: "consumed", name: f.name.trim(), kcal: n(f.kcal), protein: n(f.p), carbs: n(f.c), fat: n(f.g), fiber: 0, isEstimate: true, createdAt: Date.now() }); setF({ ...f, name: "", kcal: "", p: "", c: "", g: "" }); setOk(true); }}>
          <Field label="Nome" htmlFor="qn"><Input id="qn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <div className="grid grid-cols-4 gap-2"><Field label="kcal" htmlFor="qk"><Input id="qk" inputMode="decimal" value={f.kcal} onChange={(e) => setF({ ...f, kcal: e.target.value })} required /></Field><Field label="Prot." htmlFor="qp"><Input id="qp" inputMode="decimal" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /></Field><Field label="Carbo" htmlFor="qc"><Input id="qc" inputMode="decimal" value={f.c} onChange={(e) => setF({ ...f, c: e.target.value })} /></Field><Field label="Gord." htmlFor="qg"><Input id="qg" inputMode="decimal" value={f.g} onChange={(e) => setF({ ...f, g: e.target.value })} /></Field></div>
          <Button type="submit">Registrar</Button>{ok && <Notice kind="ok">Registrado.</Notice>}</form></Card>
      {res.length === 0 && q && <EmptyState title="Use Buscar para ver resultados" />}
    </div>
  );
}
