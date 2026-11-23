import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { EstimateBadge, Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/Progress";
import { FOOD_CATEGORIES_LIST } from "../lib/categories";
import { CONFIDENCE_LABEL, SOURCE_LABEL, nutrientsOf, type Food } from "@/modules/foods/types";
import { isValidGtin, normalizeBarcode } from "@/modules/foods/gtin";
import { validateFood } from "@/modules/foods/quality";
import { gramsToFillRemaining, scaleNutrients, shareOfGoals, simulatePortions } from "@/modules/nutrition/portions";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import { db, localDate } from "../db";
import { addFoodEntry, consumed } from "../lib/data";
import { browseFoods, invalidateFoodCache, searchFoods } from "../lib/search";
import { BarcodeBox } from "../components/BarcodeBox";
import { Chip } from "../ui";
import { useEntries, useProfile } from "../lib/hooks";

function FoodCard({ f }: { f: Food }) {
  return (
    <Link to={`/food/${f.id}`} className="card-lift flex flex-col overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="relative aspect-[4/3] bg-white">{f.image_url ? <img src={f.image_url} alt="" loading="lazy" className="absolute inset-0 size-full object-contain p-3" /> : <div className="grid size-full place-items-center text-3xl">🥫</div>}
        <span className="absolute bottom-2 right-2 rounded-full px-2.5 py-1 text-[11px] font-black text-[#06101f]" style={{ background: "var(--c-food)" }}>{f.kcal_100g != null ? Math.round(f.kcal_100g) : "—"} kcal</span></div>
      <div className="min-w-0 p-3"><p className="line-clamp-2 text-sm font-bold leading-snug">{f.name}</p><p className="mt-0.5 truncate text-xs text-muted">{f.brand ?? f.category ?? "—"}</p></div>
    </Link>
  );
}

export function FoodList() {
  const [q, setQ] = useState(""); const [cat, setCat] = useState<string | null>(null);
  const [list, setList] = useState<Food[]>([]); const [searched, setSearched] = useState(false);
  const total = useLiveQuery(() => db.foods.count(), []) ?? 0;
  useEffect(() => { if (!q.trim()) { setSearched(false); void browseFoods(cat, 24).then(setList); } }, [cat, q, total]);
  async function run(e?: React.FormEvent) { e?.preventDefault(); if (q.trim().length < 2) return; setSearched(true); setList(await searchFoods(q, cat)); }
  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Zennvy Food</p><h1 className="mt-1 text-[2rem] font-black leading-none tracking-tight">Biblioteca<br />nutricional</h1><p className="mt-2 text-sm text-muted">{total.toLocaleString("pt-BR")} produtos · fonte e data em cada dado</p></div><Link to="/food/new" className="bg-brand whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold shadow-[0_8px_20px_-8px_rgb(139_92_246/.9)] active:scale-95 transition">+ Cadastrar</Link></header>
      <Card className="space-y-3"><form className="flex gap-2" onSubmit={run}><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou marca (ex.: aveia, Nestlé)" aria-label="Buscar alimento" /><Button type="submit">Buscar</Button></form>
        <BarcodeBox />
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"><Chip active={!cat} onClick={() => setCat(null)}>Todas</Chip>{FOOD_CATEGORIES_LIST.map((c) => <Chip key={c} active={cat === c} color="var(--c-food)" onClick={() => setCat(c)}>{c}</Chip>)}</div></Card>
      <SectionTitle>{searched ? `Resultados para “${q}”` : "Em destaque"}</SectionTitle>
      {list.length === 0 ? <EmptyState title={searched ? "Nada encontrado" : "Sem itens"} description="Busque pelo código de barras (consulta o Open Food Facts quando há internet) ou cadastre a partir da embalagem." /> : <div className="zv-stagger grid grid-cols-2 gap-3">{list.map((f) => <FoodCard key={f.id} f={f} />)}</div>}
      <p className="text-xs text-muted">Dados: Open Food Facts (ODbL) e cadastros seus. Podem conter erros — confira a embalagem.</p>
    </div>
  );
}

export function FoodDetail() {
  const { id } = useParams(); const [sp] = useSearchParams(); const nav = useNavigate();
  const food = useLiveQuery(() => db.foods.get(id!), [id]);
  const profile = useProfile(); const today = localDate(); const entries = useEntries(today) ?? [];
  const mealP = MEAL_SLOTS.find((m) => m.id === sp.get("meal"))?.id;
  const defMeal: MealSlot = mealP ?? (() => { const h = new Date().getHours(); return h < 10 ? "breakfast" : h < 12 ? "morning_snack" : h < 15 ? "lunch" : h < 18 ? "afternoon_snack" : h < 22 ? "dinner" : "supper"; })();
  const [grams, setGrams] = useState<number | null>(null); const [meal, setMeal] = useState<MealSlot>(defMeal); const [msg, setMsg] = useState<string | null>(null);
  const serving = food?.serving_size_g != null ? Number(food.serving_size_g) : null;
  const g = grams ?? serving ?? 100;
  const n = food ? nutrientsOf(food) : null;
  const goals = profile?.goals ?? null; const eaten = consumed(entries);
  const current = useMemo(() => (n ? scaleNutrients(n, g > 0 ? g : 0) : null), [n, g]);
  if (food === undefined) return null;
  if (!food || !n || !current) return <Notice kind="error">Alimento não encontrado.</Notice>;
  const u = food.per_unit; const share = shareOfGoals(current.macros, goals);
  const presets = [{ grams: 30, label: `30 ${u}` }, { grams: 50, label: `50 ${u}` }, { grams: 80, label: `80 ${u}` }, { grams: 100, label: `100 ${u}` }, { grams: 150, label: `150 ${u}` }, ...(serving ? [{ grams: serving, label: `1 porção (${serving} ${u})` }] : [])].sort((a, b) => a.grams - b.grams);
  const scen = simulatePortions(n, presets, goals, eaten); const fill = gramsToFillRemaining(n, goals, eaten);
  const rows: [string, number | null, string][] = [["Calorias", n.kcal, "kcal"], ["Proteínas", n.protein, "g"], ["Carboidratos", n.carbs, "g"], ["— Açúcares", n.sugars, "g"], ["Gorduras totais", n.fat, "g"], ["— Saturadas", n.saturatedFat, "g"], ["Fibras", n.fiber, "g"], ["Sódio", n.sodium, "mg"]];
  const f1 = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }));
  return (
    <div className="space-y-4">
      <button onClick={() => nav(-1)} className="text-sm text-muted underline">← Voltar</button>
      <PageHeader title={food.name} subtitle={[food.brand, food.category, food.barcode && `EAN ${food.barcode}`].filter(Boolean).join(" · ")} />
      {food.image_url && <Card className="bg-white p-2"><img src={food.image_url} alt={`Embalagem de ${food.name}`} className="mx-auto max-h-56 object-contain" /></Card>}
      <Card>
        <SectionTitle>Quanto você vai consumir?</SectionTitle>
        <div className="mb-3 flex flex-wrap items-end gap-3"><label className="block"><span className="mb-1.5 block text-sm font-semibold">Quantidade ({u})</span><Input type="number" inputMode="decimal" min={1} max={5000} step="any" value={g || ""} onChange={(e) => setGrams(Number(e.target.value))} className="w-32" /></label>
          <div className="flex flex-wrap gap-1.5">{presets.map((p) => <button key={p.label} type="button" onClick={() => setGrams(p.grams)} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${g === p.grams ? "border-transparent bg-brand" : "border-line text-muted"}`}>{p.label}</button>)}</div></div>
        <div className="grid grid-cols-2 gap-3">{([["Calorias", current.macros.kcal, "kcal", share.kcal], ["Proteínas", current.macros.protein, "g", share.protein], ["Carboidratos", current.macros.carbs, "g", share.carbs], ["Gorduras", current.macros.fat, "g", share.fat]] as const).map(([l, v, un, s]) => (<div key={l} className="rounded-xl bg-surface-2 p-3"><p className="text-[11px] font-bold uppercase tracking-wider text-muted">{l}</p><p className="tnum mt-1 text-2xl font-black">{v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}<span className="ml-1 text-xs text-muted">{un}</span></p><p className="text-[11px] text-muted">{goals ? `${s ?? "—"}% da meta diária` : "sem meta"}</p>{goals && s != null && <ProgressBar value={s} max={100} className="mt-1.5 h-1" label={l} />}</div>))}</div>
        {current.missing.length > 0 && <Notice kind="warn" className="mt-3">A fonte não informa: {current.missing.join(", ")} (contados como 0).</Notice>}
        <div className="mt-4 rounded-xl border border-line p-3"><div className="mb-2 flex items-center gap-2"><b className="text-sm">Simulação de cenários</b><EstimateBadge>Simulação, não prescrição</EstimateBadge></div>
          {goals ? <div className="overflow-x-auto"><table className="w-full min-w-[360px] text-sm"><thead><tr className="text-left text-[11px] uppercase text-muted"><th className="pb-1">Porção</th><th className="pb-1 text-right">kcal</th><th className="pb-1 text-right">% dia</th><th className="pb-1 text-right">Sobra</th></tr></thead><tbody className="divide-y divide-line">{scen.map((s) => (<tr key={s.label} onClick={() => setGrams(s.grams)}><td className="py-1.5 font-medium">{s.label}</td><td className="tnum py-1.5 text-right">{s.macros.kcal}</td><td className="tnum py-1.5 text-right">{s.share.kcal ?? "—"}%</td><td className={`tnum py-1.5 text-right ${s.remainingAfter && s.remainingAfter.kcal < 0 ? "text-danger" : ""}`}>{s.remainingAfter ? `${s.remainingAfter.kcal}` : "—"}</td></tr>))}</tbody></table></div> : <p className="text-sm text-muted">Defina metas em Configurações para comparar com o seu dia.</p>}
          {fill != null && <p className="mt-2 text-xs text-muted">Conta simples: o saldo calórico de hoje equivale a <b className="tnum text-fg">{fill} {u}</b> deste alimento. É aritmética, não recomendação.</p>}
          {goals?.source === "estimated" && <p className="mt-1 text-xs text-muted">Metas estimadas — com nutricionista, siga as orientações do profissional.</p>}</div>
        <div className="mt-4 flex flex-wrap items-center gap-2"><Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-11 max-w-48" aria-label="Refeição">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select>
          <Button disabled={!(g > 0)} onClick={async () => { await addFoodEntry(food, g, meal); setMsg("Adicionado ao diário."); }}>Registrar consumo</Button><Button variant="secondary" disabled={!(g > 0)} onClick={async () => { await addFoodEntry(food, g, meal, "planned"); setMsg("Adicionado ao planejamento."); }}>Planejar</Button></div>
        {msg && <Notice kind="ok" className="mt-3">{msg}</Notice>}
      </Card>
      <Card><SectionTitle>Tabela nutricional</SectionTitle><table className="w-full text-sm"><thead><tr className="text-left text-[11px] uppercase text-muted"><th /><th className="pb-2 text-right">100 {u}</th>{serving && <th className="pb-2 text-right">Porção {serving} {u}</th>}</tr></thead><tbody className="divide-y divide-line">{rows.map(([l, v, un]) => (<tr key={l}><td className="py-1.5 font-medium">{l}</td><td className="tnum py-1.5 text-right">{f1(v)} <span className="text-muted">{un}</span></td>{serving && <td className="tnum py-1.5 text-right">{v == null ? "—" : f1((v * serving) / 100)} <span className="text-muted">{un}</span></td>}</tr>))}</tbody></table>{u === "ml" && <p className="mt-1 text-xs text-muted">Valores por 100 ml (bebida).</p>}</Card>
      {food.ingredients_text && <Card><SectionTitle>Ingredientes</SectionTitle><p className="text-sm text-muted">{food.ingredients_text}</p></Card>}
      <Card><SectionTitle>Origem dos dados</SectionTitle><dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm"><dt className="text-muted">Fonte</dt><dd>{food.source_url ? <a href={food.source_url} target="_blank" rel="noopener noreferrer" className="underline">{SOURCE_LABEL[food.source]}</a> : SOURCE_LABEL[food.source]}</dd><dt className="text-muted">Confiabilidade</dt><dd>{CONFIDENCE_LABEL[food.confidence]}</dd>{food.source_updated_at && <><dt className="text-muted">Atualizado na fonte</dt><dd>{new Date(food.source_updated_at).toLocaleDateString("pt-BR")}</dd></>}{food.license && <><dt className="text-muted">Licença</dt><dd>{food.license}</dd></>}</dl>{food.confidence !== "verified" && <Notice className="mt-3">Dados de base colaborativa. Confira sempre a embalagem.</Notice>}
        {food.source === "user" && <Button variant="danger" size="sm" className="mt-3" onClick={async () => { if (window.confirm("Excluir este produto?")) { await db.foods.delete(food.id); invalidateFoodCache(); nav("/food"); } }}>Excluir produto</Button>}</Card>
    </div>
  );
}

export function FoodNew() {
  const nav = useNavigate(); const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState<Record<string, string>>({ per_unit: "g" });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const num = (k: string) => { const s = (f[k] ?? "").trim().replace(",", "."); return s === "" ? null : Number(s); };
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    let barcode: string | null = null;
    if (f.barcode?.trim()) { barcode = normalizeBarcode(f.barcode); if (!barcode || !isValidGtin(barcode)) return setErr("Código de barras inválido."); }
    const row = { barcode, name: (f.name ?? "").trim(), kcal_100g: num("kcal"), protein_100g: num("p"), carbs_100g: num("c"), fat_100g: num("g"), sugars_100g: num("sug"), saturated_fat_100g: num("sat"), fiber_100g: num("fib") };
    if ([row.kcal_100g, row.protein_100g, row.carbs_100g, row.fat_100g].some((v) => v == null || Number.isNaN(v))) return setErr("Calorias, proteínas, carboidratos e gorduras são obrigatórios.");
    const r = validateFood(row);
    const msgs: Record<string, string> = { macros_exceed_100g: "Proteína + carboidrato + gordura passam de 100 g por 100 g.", sugars_exceed_carbs: "Açúcares não podem exceder os carboidratos.", fiber_exceeds_carbs: "Fibras não podem exceder os carboidratos.", satfat_exceeds_fat: "Saturada não pode exceder a gordura total.", energy_inconsistent: "As calorias não batem com os macros (4/4/9). Confira a embalagem.", no_name: "Informe o nome.", kcal_out_of_range: "Calorias fora do intervalo." };
    if (r) return setErr(msgs[r] ?? "Dados inconsistentes.");
    const id = `user-${crypto.randomUUID()}`;
    await db.foods.put({ id, barcode, name: row.name, brand: f.brand?.trim() || null, category: null, image_url: null, ingredients_text: f.ingredients?.trim() || null, serving_size_g: num("serv"), serving_description: f.servd?.trim() || null, per_unit: f.per_unit as "g" | "ml",
      kcal_100g: row.kcal_100g, protein_100g: row.protein_100g, carbs_100g: row.carbs_100g, fat_100g: row.fat_100g, sugars_100g: row.sugars_100g, saturated_fat_100g: row.saturated_fat_100g, fiber_100g: row.fiber_100g, sodium_mg_100g: num("sod"),
      source: "user", source_ref: null, source_url: null, license: null, confidence: "user_submitted", countries: [], visibility: "private", created_by: "local", source_updated_at: null, last_updated_at: new Date().toISOString() });
    invalidateFoodCache(); nav(`/food/${id}`);
  }
  const num_ = (k: string, l: string, req = false) => <Field label={l} htmlFor={k}><Input id={k} inputMode="decimal" required={req} value={f[k] ?? ""} onChange={set(k)} /></Field>;
  return (
    <div className="space-y-4"><Link to="/food" className="text-sm text-muted underline">← Zennvy Food</Link><PageHeader title="Cadastrar produto" subtitle="Copie da embalagem, coluna “por 100 g/ml”." />
      <Card><form className="space-y-4" onSubmit={save}>
        <Field label="Nome" htmlFor="name"><Input id="name" required value={f.name ?? ""} onChange={set("name")} /></Field>
        <div className="grid grid-cols-3 gap-3"><Field label="Marca" htmlFor="brand"><Input id="brand" value={f.brand ?? ""} onChange={set("brand")} /></Field><Field label="Cód. barras" htmlFor="barcode"><Input id="barcode" inputMode="numeric" value={f.barcode ?? ""} onChange={set("barcode")} /></Field><Field label="Por 100…" htmlFor="per_unit"><Select id="per_unit" value={f.per_unit} onChange={set("per_unit")}><option value="g">g</option><option value="ml">ml</option></Select></Field></div>
        <div className="grid grid-cols-2 gap-3">{num_("kcal", "Calorias (kcal)", true)}{num_("p", "Proteínas (g)", true)}{num_("c", "Carboidratos (g)", true)}{num_("g", "Gorduras (g)", true)}{num_("sug", "Açúcares (g)")}{num_("sat", "Saturadas (g)")}{num_("fib", "Fibras (g)")}{num_("sod", "Sódio (mg)")}{num_("serv", "Porção (g/ml)")}<Field label="Descrição da porção" htmlFor="servd"><Input id="servd" value={f.servd ?? ""} onChange={set("servd")} /></Field></div>
        <Field label="Ingredientes" htmlFor="ing"><Textarea id="ing" value={f.ingredients ?? ""} onChange={set("ingredients")} /></Field>
        {err && <Notice kind="error">{err}</Notice>}<Button type="submit">Salvar produto</Button><p className="text-xs text-muted">Fica só no seu aparelho, marcado como “informado por usuário”.</p></form></Card></div>
  );
}
