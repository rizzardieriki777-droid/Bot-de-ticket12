import { useLiveQuery } from "dexie-react-hooks";
import { Clock, Flame, Heart, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, SectionTitle } from "@/components/ui/Card";
import { CountUp } from "@/components/ui/CountUp";
import { Input, Select } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { scaleServings } from "@/modules/nutrition/portions";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import { scaleHousehold } from "@/modules/recipes/scale";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, SUBCATEGORIES, type Recipe, type RecipeCategory } from "@/modules/recipes/types";
import { db, loadRecipes } from "../db";
import { addRecipeEntry } from "../lib/data";
import { Chip, Photo, PhotoCard, RECIPE_IMG, useCredit } from "../ui";

const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const imgs = (r: Recipe) => [`dish-${RECIPE_IMG[r.slug] ?? r.slug}`, `r-${r.slug}`];
const CAT_COLOR: Record<RecipeCategory, string> = { doces: "var(--c-ai)", salgados: "var(--c-move)", bebidas: "var(--c-water)" };

export function RecipeList() {
  const [all, setAll] = useState<Recipe[]>([]); const [open, setOpen] = useState(false);
  const favs = new Set((useLiveQuery(() => db.favRecipes.toArray(), []) ?? []).map((f) => f.recipeId));
  const [f, setF] = useState({ cat: "" as RecipeCategory | "", sub: "", q: "", ing: "", kcal: "", prot: "", min: "", fav: false });
  useEffect(() => { void loadRecipes().then(setAll); }, []);
  const num = (s: string) => (Number(s) > 0 ? Number(s) : null);
  const list = all.filter((r) => (!f.cat || r.category === f.cat) && (!f.sub || r.subcategory === f.sub) && (!f.q || r.title.toLowerCase().includes(f.q.toLowerCase())) && (!f.ing || r.ingredient_names.includes(f.ing.toLowerCase())) && (!num(f.kcal) || r.kcal_serving <= num(f.kcal)!) && (!num(f.prot) || r.protein_g >= num(f.prot)!) && (!num(f.min) || (r.prep_minutes ?? 0) <= num(f.min)!) && (!f.fav || favs.has(r.slug)));
  return (
    <div className="space-y-4">
      <header><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Zennvy Recipes</p><h1 className="mt-1 text-[2rem] font-black leading-none tracking-tight">Receitas fit</h1><p className="mt-2 text-sm text-muted">{all.length} receitas · nutrição calculada a partir do catálogo.</p></header>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"><Chip active={!f.cat && !f.fav} onClick={() => setF({ ...f, cat: "", sub: "", fav: false })}>Todas</Chip>{(Object.keys(CATEGORY_LABEL) as RecipeCategory[]).map((c) => <Chip key={c} active={f.cat === c} color={CAT_COLOR[c]} onClick={() => setF({ ...f, cat: c, sub: "" })}>{CATEGORY_LABEL[c]}</Chip>)}<Chip active={f.fav} onClick={() => setF({ ...f, fav: !f.fav })}>★ Favoritas</Chip><Chip active={open} onClick={() => setOpen(!open)}><span className="inline-flex items-center gap-1"><SlidersHorizontal className="size-3.5" aria-hidden />Filtros</span></Chip></div>
      {f.cat && <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">{SUBCATEGORIES[f.cat].map((s) => <Chip key={s} active={f.sub === s} onClick={() => setF({ ...f, sub: f.sub === s ? "" : s })}>{s}</Chip>)}</div>}
      {open && <Card className="zv-rise grid grid-cols-2 gap-2"><Input placeholder="Nome" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Nome" /><Input placeholder="Ingrediente" value={f.ing} onChange={(e) => setF({ ...f, ing: e.target.value })} aria-label="Ingrediente" /><Input type="number" placeholder="Máx. kcal" value={f.kcal} onChange={(e) => setF({ ...f, kcal: e.target.value })} aria-label="kcal máx" /><Input type="number" placeholder="Mín. prot. (g)" value={f.prot} onChange={(e) => setF({ ...f, prot: e.target.value })} aria-label="proteína mín" /><Input type="number" placeholder="Máx. minutos" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} aria-label="tempo máx" /></Card>}
      {list.length === 0 ? <EmptyState title="Nenhuma receita com esses filtros" /> : <div className="zv-stagger grid gap-4">{list.map((r) => (
        <Link key={r.slug} to={`/recipes/${r.slug}`}>
          <PhotoCard name={imgs(r)} className="h-56" tint={r.category === "doces" ? "from-orange-400/50 to-fuchsia-500/50" : r.category === "salgados" ? "from-emerald-400/50 to-blue-500/50" : "from-indigo-500/50 to-cyan-400/50"}>
            <div className="absolute left-4 top-4 flex gap-2"><span className="rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#06101f]" style={{ background: CAT_COLOR[r.category] }}>{CATEGORY_LABEL[r.category]}</span>{favs.has(r.slug) && <span className="rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-fuchsia-600">★</span>}</div>
            <h3 className="text-xl font-black leading-tight drop-shadow">{r.title}</h3>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-white/85"><span className="inline-flex items-center gap-1"><Flame className="size-3.5" aria-hidden />{Math.round(r.kcal_serving)} kcal</span><span>P {n1(r.protein_g)} g</span>{r.prep_minutes != null && <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{r.prep_minutes} min</span>}{r.difficulty && <span>{DIFFICULTY_LABEL[r.difficulty]}</span>}</div>
          </PhotoCard>
        </Link>))}</div>}
    </div>
  );
}

export function RecipeDetail() {
  const { slug } = useParams(); const [r, setR] = useState<Recipe | null | undefined>(undefined);
  const isFav = useLiveQuery(async () => !!(await db.favRecipes.get(slug!)), [slug]);
  const [servings, setServings] = useState(1); const [eat, setEat] = useState(1); const [meal, setMeal] = useState<MealSlot>("lunch"); const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { void loadRecipes().then((a) => { const x = a.find((y) => y.slug === slug) ?? null; setR(x); if (x) setServings(x.servings); }); }, [slug]);
  const keys = r ? imgs(r) : [];
  const credit = useCredit(keys);
  if (r === undefined) return null;
  if (!r) return <Notice kind="error">Receita não encontrada.</Notice>;
  const factor = servings / r.servings;
  return (
    <div className="space-y-4 pb-4">
      <PhotoCard name={keys} className="-mx-1 h-72" tint="from-indigo-500/50 to-fuchsia-500/50">
        <Link to="/recipes" className="absolute left-4 top-4 rounded-full bg-black/40 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur">← Receitas</Link>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">{[CATEGORY_LABEL[r.category], r.subcategory].filter(Boolean).join(" · ")}</p>
        <h1 className="mt-1 text-3xl font-black leading-[1.05] drop-shadow">{r.title}</h1>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">{r.prep_minutes != null && <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur"><Clock className="size-3.5" aria-hidden />{r.prep_minutes} min</span>}{r.difficulty && <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{DIFFICULTY_LABEL[r.difficulty]}</span>}<span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{r.servings} porç{r.servings > 1 ? "ões" : "ão"}</span></div>
      </PhotoCard>
      {r.description && <p className="px-1 text-muted">{r.description}</p>}
      <Card>
        <SectionTitle>Por porção · estimativa</SectionTitle>
        <p className="tnum text-6xl font-black leading-none"><CountUp value={Math.round(r.kcal_serving)} /><span className="ml-1 text-lg font-semibold text-muted">kcal</span></p>
        <dl className="mt-4 grid grid-cols-4 gap-2 text-center">{([["Prot.", r.protein_g, "var(--c-ai)"], ["Carbo", r.carbs_g, "var(--c-water)"], ["Gord.", r.fat_g, "var(--c-food)"], ["Fibras", r.fiber_g, "var(--c-move)"]] as const).map(([l, v, c]) => <div key={l} className="rounded-2xl bg-surface-2 p-2.5"><dt className="text-[10px] font-bold uppercase tracking-wider" style={{ color: c }}>{l}</dt><dd className="tnum mt-1 text-lg font-black">{n1(v)}<span className="text-[10px] font-semibold text-muted"> g</span></dd></div>)}</dl>
        <p className="mt-3 text-xs text-muted">Calculado somando os ingredientes do catálogo Zennvy Food. Total da receita: {Math.round(r.kcal_serving * r.servings)} kcal.</p>
      </Card>
      <Card className="space-y-3"><SectionTitle>Registrar no diário</SectionTitle><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm font-semibold">Porções <Input type="number" min={0.25} max={20} step={0.25} value={eat} onChange={(e) => setEat(Number(e.target.value))} className="h-10 w-24" /></label><Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-10 max-w-44" aria-label="Refeição">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></div>
        <div className="flex gap-2"><Button disabled={!(eat > 0)} onClick={async () => { await addRecipeEntry(r, eat, meal); setMsg(`Registrado: ${Math.round(r.kcal_serving * eat)} kcal.`); }}>Registrar consumo</Button><Button variant="secondary" onClick={() => (isFav ? db.favRecipes.delete(r.slug) : db.favRecipes.put({ recipeId: r.slug }))}><Heart className={`size-4 ${isFav ? "fill-current text-ai" : ""}`} aria-hidden />{isFav ? "Favorita" : "Favoritar"}</Button></div>{msg && <Notice kind="ok">{msg}</Notice>}</Card>
      <Card><div className="mb-2 flex items-center justify-between"><SectionTitle>Ingredientes</SectionTitle><div className="flex items-center gap-2 text-sm"><button aria-label="Menos" className="grid size-8 place-items-center rounded-full border border-line font-bold active:scale-90 transition" onClick={() => setServings((s) => Math.max(1, s - 1))}>−</button><span className="tnum min-w-20 text-center font-bold">{servings} porç{servings > 1 ? "ões" : "ão"}</span><button aria-label="Mais" className="grid size-8 place-items-center rounded-full border border-line font-bold active:scale-90 transition" onClick={() => setServings((s) => Math.min(100, s + 1))}>+</button></div></div>
        <ul className="divide-y divide-line text-sm">{r.ingredients.map((i) => <li key={i.name} className="flex justify-between gap-4 py-2.5"><span className="font-medium">{i.name}</span><span className="text-right"><b className="tnum">{n1(scaleServings(i.grams, 1, factor))} g</b>{i.household && <span className="block text-xs text-muted">{scaleHousehold(i.household, factor)}</span>}</span></li>)}</ul>{servings !== r.servings && <p className="mt-2 text-xs text-muted">Ajustado de {r.servings} para {servings} porções. O valor por porção não muda.</p>}</Card>
      <Card><SectionTitle>Modo de preparo</SectionTitle><ol className="space-y-3">{r.steps.map((s, i) => <li key={i} className="flex gap-3 text-sm leading-relaxed"><span className="bg-brand grid size-7 shrink-0 place-items-center rounded-full text-xs font-black">{i + 1}</span><span className="pt-0.5">{s}</span></li>)}</ol></Card>
      <p className="px-1 text-[11px] leading-relaxed text-muted">Receita: {r.source_name}{r.license ? ` · ${r.license}` : ""}. {credit ? <>Foto: {credit.title}{credit.artist ? ` — ${credit.artist}` : ""} ({credit.license}){credit.page && <> · <a className="underline" href={credit.page} target="_blank" rel="noreferrer">fonte</a></>}.</> : null} Líquidos com densidade ≈ 1 g/ml.</p>
    </div>
  );
}
void Photo;
