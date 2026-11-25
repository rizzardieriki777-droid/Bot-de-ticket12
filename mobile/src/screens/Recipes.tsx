import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, Clock, Heart, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../ds/Button";
import { BackLink, Card, EmptyState, PageHeader, SectionTitle } from "../ds/Card";
import { CountUp } from "@/components/ui/CountUp";
import { Input, Select } from "../ds/Form";
import { Notice } from "../ds/Notice";
import { scaleServings } from "@/modules/nutrition/portions";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import { scaleHousehold } from "@/modules/recipes/scale";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, SUBCATEGORIES, type Recipe, type RecipeCategory } from "@/modules/recipes/types";
import { db, loadRecipes } from "../db";
import { addRecipeEntry } from "../lib/data";
import { Chip, Photo, RECIPE_IMG, useCredit } from "../ui";

const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const imgs = (r: Recipe) => [`dish-${RECIPE_IMG[r.slug] ?? r.slug}`, `r-${r.slug}`];
const CAT_COLOR: Record<RecipeCategory, string> = { doces: "var(--d-food)", salgados: "var(--d-energy)", bebidas: "var(--d-water)" };

export function RecipeList() {
  const [all, setAll] = useState<Recipe[]>([]); const [open, setOpen] = useState(false);
  const favs = new Set((useLiveQuery(() => db.favRecipes.toArray(), []) ?? []).map((f) => f.recipeId));
  const [f, setF] = useState({ cat: "" as RecipeCategory | "", sub: "", q: "", ing: "", kcal: "", prot: "", min: "", fav: false });
  useEffect(() => { void loadRecipes().then(setAll); }, []);
  const num = (s: string) => (Number(s) > 0 ? Number(s) : null);
  const list = all.filter((r) => (!f.cat || r.category === f.cat) && (!f.sub || r.subcategory === f.sub) && (!f.q || r.title.toLowerCase().includes(f.q.toLowerCase())) && (!f.ing || r.ingredient_names.includes(f.ing.toLowerCase())) && (!num(f.kcal) || r.kcal_serving <= num(f.kcal)!) && (!num(f.prot) || r.protein_g >= num(f.prot)!) && (!num(f.min) || (r.prep_minutes ?? 0) <= num(f.min)!) && (!f.fav || favs.has(r.slug)));
  return (
    <div className="space-y-4">
      <PageHeader back={{ to: "/plano", label: "Nutrição" }} eyebrow="Zennvy Food" title="Receitas" subtitle={`${all.length} receitas · nutrição calculada a partir do catálogo.`} />
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1"><Chip active={!f.cat && !f.fav} onClick={() => setF({ ...f, cat: "", sub: "", fav: false })}>Todas</Chip>{(Object.keys(CATEGORY_LABEL) as RecipeCategory[]).map((c) => <Chip key={c} active={f.cat === c} color={CAT_COLOR[c]} onClick={() => setF({ ...f, cat: c, sub: "" })}>{CATEGORY_LABEL[c]}</Chip>)}<Chip active={f.fav} onClick={() => setF({ ...f, fav: !f.fav })}>★ Favoritas</Chip><Chip active={open} onClick={() => setOpen(!open)}><span className="inline-flex items-center gap-1"><SlidersHorizontal className="size-3.5" aria-hidden />Filtros</span></Chip></div>
      {f.cat && <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">{SUBCATEGORIES[f.cat].map((s) => <Chip key={s} active={f.sub === s} onClick={() => setF({ ...f, sub: f.sub === s ? "" : s })}>{s}</Chip>)}</div>}
      {open && <Card className="zv-rise grid grid-cols-2 gap-2 p-3"><Input placeholder="Nome" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Nome" /><Input placeholder="Ingrediente" value={f.ing} onChange={(e) => setF({ ...f, ing: e.target.value })} aria-label="Ingrediente" /><Input type="number" placeholder="Máx. kcal" value={f.kcal} onChange={(e) => setF({ ...f, kcal: e.target.value })} aria-label="kcal máx" /><Input type="number" placeholder="Mín. prot. (g)" value={f.prot} onChange={(e) => setF({ ...f, prot: e.target.value })} aria-label="proteína mín" /><Input type="number" placeholder="Máx. minutos" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} aria-label="tempo máx" /></Card>}
      {list.length === 0 ? <Card><EmptyState icon={SlidersHorizontal} title="Nenhuma receita com esses filtros" description="Ajuste ou limpe os filtros para ver mais opções." /></Card> : <div className="zv-card zv-list zv-stagger overflow-hidden">{list.map((r) => (
        <Link key={r.slug} to={`/recipes/${r.slug}`} className="flex items-center gap-3.5 p-3.5 pr-4">
          <Photo name={imgs(r)} className="size-[68px] shrink-0 rounded-[14px]" tint="from-[#c9a9f5]/25 to-[#dfff79]/15" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[.12em]" style={{ color: CAT_COLOR[r.category] }}><span className="zv-blade h-2 w-1" style={{ background: CAT_COLOR[r.category] }} aria-hidden />{CATEGORY_LABEL[r.category]}{favs.has(r.slug) && <Heart className="ml-1 size-3 fill-current text-food" aria-label="Favorita" />}</p>
            <h3 className="mt-1 line-clamp-2 text-[14.5px] font-semibold leading-snug">{r.title}</h3>
            <p className="tnum mt-1 flex flex-wrap gap-x-3 text-[12px] text-muted"><span className="font-semibold text-fg">{Math.round(r.kcal_serving)} kcal</span><span>P {n1(r.protein_g)} g</span>{r.prep_minutes != null && <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden />{r.prep_minutes} min</span>}</p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />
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
      <BackLink to="/recipes" label="Receitas" />
      <header className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.14em]" style={{ color: CAT_COLOR[r.category] }}><span className="zv-blade h-2.5 w-1.5" style={{ background: CAT_COLOR[r.category] }} aria-hidden />{[CATEGORY_LABEL[r.category], r.subcategory].filter(Boolean).join(" · ")}</p>
          <h1 className="t-display mt-2 text-[26px]">{r.title}</h1>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[12px] font-medium text-muted">{r.prep_minutes != null && <span className="inline-flex items-center gap-1 rounded-[8px] bg-surface-2 px-2 py-1"><Clock className="size-3.5" aria-hidden />{r.prep_minutes} min</span>}{r.difficulty && <span className="rounded-[8px] bg-surface-2 px-2 py-1">{DIFFICULTY_LABEL[r.difficulty]}</span>}<span className="rounded-[8px] bg-surface-2 px-2 py-1">{r.servings} porç{r.servings > 1 ? "ões" : "ão"}</span></div>
        </div>
        <Photo name={keys} className="size-[92px] shrink-0 rounded-[18px]" tint="from-[#c9a9f5]/25 to-[#dfff79]/15" eager />
      </header>
      {r.description && <p className="text-[14px] leading-relaxed text-muted">{r.description}</p>}
      <Card tone="pink">
        <SectionTitle eyebrow="Por porção · estimativa">Informação nutricional</SectionTitle>
        <p className="t-num text-[52px]"><CountUp value={Math.round(r.kcal_serving)} /><span className="t-unit ml-1.5 text-[16px]">kcal</span></p>
        <dl className="mt-4 grid grid-cols-4 gap-2 text-center">{([["Prot.", r.protein_g, "var(--d-body)"], ["Carbo", r.carbs_g, "var(--d-energy)"], ["Gord.", r.fat_g, "var(--d-food)"], ["Fibras", r.fiber_g, "var(--d-water)"]] as const).map(([l, v, c]) => <div key={l} className="zv-well px-2 py-2.5"><dt className="flex items-center justify-center gap-1 text-[10.5px] font-semibold text-muted"><span className="zv-blade h-2 w-1" style={{ background: c }} aria-hidden />{l}</dt><dd className="t-num mt-1.5 text-[17px]">{n1(v)}<span className="t-unit text-[10px]"> g</span></dd></div>)}</dl>
        <p className="mt-3 text-xs text-muted">Calculado somando os ingredientes do catálogo Zennvy Food. Total da receita: {Math.round(r.kcal_serving * r.servings)} kcal.</p>
      </Card>
      <Card className="space-y-3"><SectionTitle>Registrar no diário</SectionTitle><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm font-semibold">Porções <Input type="number" min={0.25} max={20} step={0.25} value={eat} onChange={(e) => setEat(Number(e.target.value))} className="h-10 w-24" /></label><Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-10 max-w-44" aria-label="Refeição">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></div>
        <div className="flex gap-2"><Button disabled={!(eat > 0)} onClick={async () => { await addRecipeEntry(r, eat, meal); setMsg(`Registrado: ${Math.round(r.kcal_serving * eat)} kcal.`); }}>Registrar consumo</Button><Button variant="secondary" onClick={() => (isFav ? db.favRecipes.delete(r.slug) : db.favRecipes.put({ recipeId: r.slug }))}><Heart className={`size-4 ${isFav ? "fill-current text-ai" : ""}`} aria-hidden />{isFav ? "Favorita" : "Favoritar"}</Button></div>{msg && <Notice kind="ok">{msg}</Notice>}</Card>
      <Card><div className="mb-2 flex items-center justify-between"><SectionTitle>Ingredientes</SectionTitle><div className="flex items-center gap-2 text-sm"><button aria-label="Menos" className="zv-press grid size-8 place-items-center rounded-[10px] bg-surface-2 font-bold" onClick={() => setServings((s) => Math.max(1, s - 1))}>−</button><span className="tnum min-w-20 text-center font-bold">{servings} porç{servings > 1 ? "ões" : "ão"}</span><button aria-label="Mais" className="zv-press grid size-8 place-items-center rounded-[10px] bg-surface-2 font-bold" onClick={() => setServings((s) => Math.min(100, s + 1))}>+</button></div></div>
        <ul className="divide-y divide-line text-sm">{r.ingredients.map((i) => <li key={i.name} className="flex justify-between gap-4 py-2.5"><span className="font-medium">{i.name}</span><span className="text-right"><b className="tnum">{n1(scaleServings(i.grams, 1, factor))} g</b>{i.household && <span className="block text-xs text-muted">{scaleHousehold(i.household, factor)}</span>}</span></li>)}</ul>{servings !== r.servings && <p className="mt-2 text-xs text-muted">Ajustado de {r.servings} para {servings} porções. O valor por porção não muda.</p>}</Card>
      <Card><SectionTitle>Modo de preparo</SectionTitle><ol className="space-y-3">{r.steps.map((s, i) => <li key={i} className="flex gap-3 text-sm leading-relaxed"><span className="t-num grid size-7 shrink-0 place-items-center rounded-[9px] bg-surface-2 text-[12px] text-accent">{i + 1}</span><span className="pt-0.5">{s}</span></li>)}</ol></Card>
      <p className="px-1 text-[11px] leading-relaxed text-muted">Receita: {r.source_name}{r.license ? ` · ${r.license}` : ""}. {credit ? <>Foto: {credit.title}{credit.artist ? ` — ${credit.artist}` : ""} ({credit.license}){credit.page && <> · <a className="underline" href={credit.page} target="_blank" rel="noreferrer">fonte</a></>}.</> : null} Líquidos com densidade ≈ 1 g/ml.</p>
    </div>
  );
}
