import { useLiveQuery } from "dexie-react-hooks";
import { Clock, Flame, Heart } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ZennvyMark } from "@/components/brand/ZennvyMark";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Form";
import { EstimateBadge, Notice } from "@/components/ui/Notice";
import { scaleServings } from "@/modules/nutrition/portions";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import { scaleHousehold } from "@/modules/recipes/scale";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, SUBCATEGORIES, type Recipe, type RecipeCategory } from "@/modules/recipes/types";
import { db, loadRecipes } from "../db";
import { addRecipeEntry } from "../lib/data";

const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function RecipeList() {
  const [all, setAll] = useState<Recipe[]>([]);
  const favs = new Set((useLiveQuery(() => db.favRecipes.toArray(), []) ?? []).map((f) => f.recipeId));
  const [f, setF] = useState({ cat: "" as RecipeCategory | "", sub: "", q: "", ing: "", kcal: "", prot: "", min: "", fav: false });
  useEffect(() => { void loadRecipes().then(setAll); }, []);
  const num = (s: string) => (Number(s) > 0 ? Number(s) : null);
  const list = all.filter((r) => (!f.cat || r.category === f.cat) && (!f.sub || r.subcategory === f.sub) && (!f.q || r.title.toLowerCase().includes(f.q.toLowerCase())) && (!f.ing || r.ingredient_names.includes(f.ing.toLowerCase())) && (!num(f.kcal) || r.kcal_serving <= num(f.kcal)!) && (!num(f.prot) || r.protein_g >= num(f.prot)!) && (!num(f.min) || (r.prep_minutes ?? 0) <= num(f.min)!) && (!f.fav || favs.has(r.slug)));
  const chip = (a: boolean) => `rounded-full border px-3 py-1.5 text-xs font-bold ${a ? "border-transparent bg-brand text-ink" : "border-line text-muted"}`;
  return (
    <div className="space-y-4">
      <PageHeader title="Zennvy Recipes" subtitle={`${all.length} receitas com nutrição calculada a partir do catálogo Zennvy Food.`} />
      <div className="flex flex-wrap gap-1.5"><button className={chip(!f.cat)} onClick={() => setF({ ...f, cat: "", sub: "" })}>Todas</button>{(Object.keys(CATEGORY_LABEL) as RecipeCategory[]).map((c) => <button key={c} className={chip(f.cat === c)} onClick={() => setF({ ...f, cat: c, sub: "" })}>{CATEGORY_LABEL[c]}</button>)}<button className={chip(f.fav)} onClick={() => setF({ ...f, fav: !f.fav })}>★ Favoritas</button></div>
      {f.cat && <div className="flex flex-wrap gap-1.5">{SUBCATEGORIES[f.cat].map((s) => <button key={s} className={chip(f.sub === s)} onClick={() => setF({ ...f, sub: f.sub === s ? "" : s })}>{s}</button>)}</div>}
      <Card className="grid grid-cols-2 gap-2"><Input placeholder="Nome" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Nome" /><Input placeholder="Ingrediente" value={f.ing} onChange={(e) => setF({ ...f, ing: e.target.value })} aria-label="Ingrediente" /><Input type="number" placeholder="Máx. kcal" value={f.kcal} onChange={(e) => setF({ ...f, kcal: e.target.value })} aria-label="kcal máx" /><Input type="number" placeholder="Mín. prot. (g)" value={f.prot} onChange={(e) => setF({ ...f, prot: e.target.value })} aria-label="proteína mín" /><Input type="number" placeholder="Máx. minutos" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} aria-label="tempo máx" /></Card>
      {list.length === 0 ? <EmptyState title="Nenhuma receita com esses filtros" /> : <div className="grid gap-3">{list.map((r) => (
        <Link key={r.slug} to={`/recipes/${r.slug}`} className="overflow-hidden rounded-card border border-line bg-surface"><div className="relative grid aspect-[16/7] place-items-center bg-surface-2"><ZennvyMark className="w-12 text-muted/30" title="" aria-hidden /><span className="absolute left-3 top-3 rounded-full bg-ink/80 px-2.5 py-1 text-[10px] font-bold uppercase text-white">{CATEGORY_LABEL[r.category]}</span>{favs.has(r.slug) && <span className="absolute right-3 top-3 rounded-full bg-brand px-2 py-1 text-[10px] font-black text-ink">★</span>}</div>
          <div className="space-y-1.5 p-4"><h3 className="font-bold">{r.title}</h3><div className="flex flex-wrap gap-x-3 text-xs text-muted"><span className="inline-flex items-center gap-1"><Flame className="size-3.5" />{Math.round(r.kcal_serving)} kcal</span><span>P {n1(r.protein_g)} g</span>{r.prep_minutes != null && <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{r.prep_minutes} min</span>}{r.difficulty && <span>{DIFFICULTY_LABEL[r.difficulty]}</span>}</div></div></Link>))}</div>}
    </div>
  );
}

export function RecipeDetail() {
  const { slug } = useParams(); const [r, setR] = useState<Recipe | null | undefined>(undefined);
  const isFav = useLiveQuery(async () => !!(await db.favRecipes.get(slug!)), [slug]);
  const [servings, setServings] = useState(1); const [eat, setEat] = useState(1); const [meal, setMeal] = useState<MealSlot>("lunch"); const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { void loadRecipes().then((a) => { const x = a.find((y) => y.slug === slug) ?? null; setR(x); if (x) setServings(x.servings); }); }, [slug]);
  if (r === undefined) return null;
  if (!r) return <Notice kind="error">Receita não encontrada.</Notice>;
  const factor = servings / r.servings;
  return (
    <div className="space-y-4">
      <Link to="/recipes" className="text-sm text-muted underline">← Zennvy Recipes</Link>
      <PageHeader title={r.title} subtitle={[CATEGORY_LABEL[r.category], r.subcategory, r.prep_minutes != null && `${r.prep_minutes} min`, r.difficulty && DIFFICULTY_LABEL[r.difficulty]].filter(Boolean).join(" · ")} />
      {r.description && <p className="-mt-2 text-muted">{r.description}</p>}
      <Card><div className="mb-2 flex items-center justify-between"><SectionTitle>Por porção</SectionTitle><EstimateBadge>Calculado a partir do catálogo</EstimateBadge></div>
        <p className="tnum text-5xl font-black">{Math.round(r.kcal_serving)}<span className="ml-1 text-lg text-muted">kcal</span></p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">{([["Proteínas", r.protein_g], ["Carboidratos", r.carbs_g], ["Gorduras", r.fat_g], ["Fibras", r.fiber_g]] as const).map(([l, v]) => <div key={l} className="rounded-xl bg-surface-2 p-3"><dt className="text-[11px] font-bold uppercase text-muted">{l}</dt><dd className="tnum mt-1 text-xl font-black">{n1(v)} g</dd></div>)}</dl></Card>
      <Card className="space-y-3"><SectionTitle>Registrar no diário</SectionTitle><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm font-semibold">Porções <Input type="number" min={0.25} max={20} step={0.25} value={eat} onChange={(e) => setEat(Number(e.target.value))} className="h-10 w-24" /></label><Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-10 max-w-44" aria-label="Refeição">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></div>
        <div className="flex gap-2"><Button disabled={!(eat > 0)} onClick={async () => { await addRecipeEntry(r, eat, meal); setMsg(`Registrado: ${Math.round(r.kcal_serving * eat)} kcal.`); }}>Registrar consumo</Button><Button variant="secondary" onClick={() => (isFav ? db.favRecipes.delete(r.slug) : db.favRecipes.put({ recipeId: r.slug }))}><Heart className={`size-4 ${isFav ? "fill-current" : ""}`} />{isFav ? "Favorita" : "Favoritar"}</Button></div>{msg && <Notice kind="ok">{msg}</Notice>}</Card>
      <Card><div className="mb-2 flex items-center justify-between"><SectionTitle>Ingredientes</SectionTitle><div className="flex items-center gap-2 text-sm"><button aria-label="Menos" className="grid size-8 place-items-center rounded-full border border-line font-bold" onClick={() => setServings((s) => Math.max(1, s - 1))}>−</button><span className="tnum min-w-20 text-center font-bold">{servings} porç{servings > 1 ? "ões" : "ão"}</span><button aria-label="Mais" className="grid size-8 place-items-center rounded-full border border-line font-bold" onClick={() => setServings((s) => Math.min(100, s + 1))}>+</button></div></div>
        <ul className="divide-y divide-line text-sm">{r.ingredients.map((i) => <li key={i.name} className="flex justify-between gap-4 py-2.5"><span className="font-medium">{i.name}</span><span className="text-right"><b className="tnum">{n1(scaleServings(i.grams, 1, factor))} g</b>{i.household && <span className="block text-xs text-muted">{scaleHousehold(i.household, factor)}</span>}</span></li>)}</ul>{servings !== r.servings && <p className="mt-2 text-xs text-muted">Ajustado de {r.servings} para {servings} porções. O valor por porção não muda.</p>}</Card>
      <Card><SectionTitle>Modo de preparo</SectionTitle><ol className="space-y-3">{r.steps.map((s, i) => <li key={i} className="flex gap-3 text-sm"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-black text-ink">{i + 1}</span><span>{s}</span></li>)}</ol></Card>
      <p className="text-xs text-muted">Receita: {r.source_name}{r.license ? ` · ${r.license}` : ""}. Líquidos com densidade ≈ 1 g/ml.</p>
    </div>
  );
}
