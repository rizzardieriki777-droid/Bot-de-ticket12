import { useLiveQuery } from "dexie-react-hooks";
import { Camera, Send, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Form";
import { EstimateBadge, Notice } from "@/components/ui/Notice";
import { validateFood } from "@/modules/foods/quality";
import { MEAL_SLOTS, type MealSlot } from "@/modules/nutrition/types";
import { analyzeLabel, analyzeMeal, chat, imageToBase64, AiError, type LabelResult, type MealResult } from "../ai";
import { db, localDate } from "../db";
import { invalidateFoodCache } from "../lib/search";
import { useProfile } from "../lib/hooks";

const QUICK = ["Como está meu dia até agora?", "Sugira um lanche com o que ainda me resta hoje", "Interprete minha evolução de peso", "Quais receitas do catálogo combinam com meu dia?", "Como estou de hidratação?"];

export function Ai() {
  const profile = useProfile();
  const msgs = useLiveQuery(() => db.ai.orderBy("ts").toArray(), []) ?? [];
  const [tab, setTab] = useState<"chat" | "label" | "meal">("chat");
  const [input, setInput] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length, busy]);

  async function send(text: string) {
    const t = text.trim(); if (!t || busy) return;
    setErr(null); setInput(""); setBusy(true);
    await db.ai.add({ role: "user", content: t, ts: Date.now() });
    try { const hist = (await db.ai.orderBy("ts").toArray()).map((m) => ({ role: m.role, content: m.content })); const a = await chat(hist); await db.ai.add({ role: "assistant", content: a, ts: Date.now() }); }
    catch (e) { setErr(e instanceof AiError ? e.message : "Falha ao consultar a IA."); }
    setBusy(false);
  }
  if (!profile) return null;
  return (
    <div className="space-y-4">
      <header className="flex items-center gap-4"><div className="relative grid size-16 shrink-0 place-items-center"><span className="bg-brand zv-aurora zv-float absolute inset-0 rounded-full blur-md opacity-70" aria-hidden /><span className="bg-brand zv-aurora relative grid size-14 place-items-center rounded-full"><Sparkles className="size-7" aria-hidden /></span></div><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Zennvy AI</p><h1 className="text-2xl font-black leading-tight tracking-tight">Seu assistente<br />de performance</h1></div></header>
      <div className="glass inline-flex rounded-full p-1 text-sm font-bold">{([["chat", "Conversa"], ["label", "Rótulo"], ["meal", "Refeição"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 transition ${tab === k ? "bg-brand shadow-[0_6px_16px_-6px_rgb(139_92_246/.9)]" : "text-muted"}`}>{l}</button>)}</div>
      {!profile.consentAi && <Notice kind="warn">A IA está sem acesso ao seu perfil. Ative em <Link to="/settings" className="underline">Configurações</Link> para respostas personalizadas.</Notice>}
      {tab === "chat" && (<>
        <Card className="space-y-3">
          {msgs.length === 0 && <div className="space-y-2"><div className="flex items-center gap-2 text-sm text-muted"><Sparkles className="size-4" aria-hidden />Pergunte sobre sua alimentação, treinos e evolução.</div><div className="flex flex-wrap gap-2">{QUICK.map((q) => <button key={q} onClick={() => send(q)} className="card-lift rounded-full border border-line bg-surface px-3.5 py-2 text-left text-xs font-semibold">{q}</button>)}</div></div>}
          {msgs.map((m) => <div key={m.id} className={`zv-rise max-w-[92%] whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed ${m.role === "user" ? "bg-brand ml-auto rounded-[22px] rounded-br-md" : "rounded-[22px] rounded-bl-md bg-surface-2"}`}>{m.content}</div>)}
          {busy && <div className="flex w-20 items-center justify-center gap-1.5 rounded-[22px] rounded-bl-md bg-surface-2 px-4 py-4" aria-label="Pensando">{[0, 1, 2].map((i) => <span key={i} className="zv-dot size-2 rounded-full bg-ai" style={{ animationDelay: `${i * 0.18}s` }} />)}</div>}
          <div ref={end} />
        </Card>
        {err && <Notice kind="error">{err}</Notice>}
        <form className="sticky bottom-20 flex gap-2 bg-bg py-2" onSubmit={(e) => { e.preventDefault(); void send(input); }}><Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Pergunte algo…" aria-label="Mensagem" maxLength={2000} /><Button type="submit" disabled={busy || !input.trim()} aria-label="Enviar"><Send className="size-5" /></Button></form>
        {msgs.length > 0 && <button onClick={() => { if (window.confirm("Apagar a conversa?")) void db.ai.clear(); }} className="inline-flex items-center gap-1 text-xs text-muted underline"><Trash2 className="size-3.5" />Apagar conversa</button>}
        <Notice>A Zennvy AI pode errar e não substitui médicos ou nutricionistas. Nunca use para decidir sobre medicamentos.</Notice>
      </>)}
      {tab === "label" && <LabelTab />}
      {tab === "meal" && <MealTab />}
    </div>
  );
}

function CameraButton({ onFile, label }: { onFile: (f: File) => void; label: string }) {
  return <label className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-brand px-6 font-semibold shadow-[0_10px_26px_-10px_rgb(139_92_246/.9)] active:scale-95 transition"><Camera className="size-5" aria-hidden />{label}<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} /></label>;
}

function LabelTab() {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [r, setR] = useState<LabelResult | null>(null); const [saved, setSaved] = useState<string | null>(null);
  async function run(f: File) { setBusy(true); setErr(null); setR(null); setSaved(null); try { setR(await analyzeLabel(await imageToBase64(f))); } catch (e) { setErr(e instanceof AiError ? e.message : "Não foi possível ler a imagem."); } setBusy(false); }
  // converte para base 100 quando o rótulo é por porção
  const factor = r ? (r.per === "porcao" ? (r.serving_size && r.serving_size > 0 ? 100 / r.serving_size : null) : 1) : null;
  const s = (v: number | null) => (v == null || factor == null ? null : Math.round(v * factor * 100) / 100);
  const row = r && factor != null ? { name: r.name ?? "", kcal_100g: s(r.kcal), protein_100g: s(r.protein), carbs_100g: s(r.carbs), sugars_100g: s(r.sugars), fat_100g: s(r.fat), saturated_fat_100g: s(r.saturated_fat), fiber_100g: s(r.fiber), sodium_mg_100g: s(r.sodium_mg), barcode: null } : null;
  const problem = row ? validateFood(row) : null;
  return (
    <Card className="space-y-4"><SectionTitle>Análise de rótulo por foto</SectionTitle><p className="text-sm text-muted">Fotografe a tabela nutricional. A IA transcreve os números; você confere antes de salvar.</p>
      <CameraButton onFile={run} label={busy ? "Lendo…" : "Fotografar rótulo"} />{err && <Notice kind="error">{err}</Notice>}
      {r && (<div className="space-y-3"><div className="flex items-center gap-2"><b>{r.name ?? "Produto sem nome"}</b><EstimateBadge>Leitura por IA · confiança {r.confidence}</EstimateBadge></div>
        {factor == null ? <Notice kind="warn">O rótulo é por porção, mas o tamanho da porção não foi lido. Não é possível converter para 100 g.</Notice> : (<table className="w-full text-sm"><tbody className="divide-y divide-line">{([["Calorias", row!.kcal_100g, "kcal"], ["Proteínas", row!.protein_100g, "g"], ["Carboidratos", row!.carbs_100g, "g"], ["Açúcares", row!.sugars_100g, "g"], ["Gorduras", row!.fat_100g, "g"], ["Saturadas", row!.saturated_fat_100g, "g"], ["Fibras", row!.fiber_100g, "g"], ["Sódio", row!.sodium_mg_100g, "mg"]] as const).map(([l, v, u]) => <tr key={l}><td className="py-1.5 font-medium">{l}</td><td className="tnum py-1.5 text-right">{v ?? "—"} {v != null && <span className="text-muted">{u}</span>}</td></tr>)}</tbody></table>)}
        <p className="text-xs text-muted">Valores por 100 {r.per === "100ml" ? "ml" : "g"}{r.per === "porcao" ? ` (convertidos da porção de ${r.serving_size} g/ml)` : ""}.</p>
        {r.notes && <Notice>{r.notes}</Notice>}{problem && <Notice kind="warn">Os números lidos não fecham ({problem}). Releia a foto ou cadastre manualmente.</Notice>}
        {row && !problem && factor != null && <Button onClick={async () => { const id = `user-${crypto.randomUUID()}`; await db.foods.put({ id, barcode: null, name: (r.name ?? "Produto lido por IA").slice(0, 200), brand: r.brand, category: null, image_url: null, ingredients_text: null, serving_size_g: r.per === "porcao" ? r.serving_size : null, serving_description: null, per_unit: r.per === "100ml" ? "ml" : "g", kcal_100g: row.kcal_100g, protein_100g: row.protein_100g, carbs_100g: row.carbs_100g, sugars_100g: row.sugars_100g, fat_100g: row.fat_100g, saturated_fat_100g: row.saturated_fat_100g, fiber_100g: row.fiber_100g, sodium_mg_100g: row.sodium_mg_100g, source: "user", source_ref: null, source_url: null, license: null, confidence: "user_submitted", countries: [], visibility: "private", created_by: "local-ai", source_updated_at: null, last_updated_at: new Date().toISOString() }); invalidateFoodCache(); setSaved(id); }}>Salvar no Zennvy Food</Button>}
        {saved && <Notice kind="ok">Salvo. <Link to={`/food/${saved}`} className="underline">Abrir e registrar consumo</Link></Notice>}</div>)}
    </Card>
  );
}

function MealTab() {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [r, setR] = useState<MealResult | null>(null); const [hint, setHint] = useState(""); const [meal, setMeal] = useState<MealSlot>("lunch"); const [ok, setOk] = useState(false);
  async function run(f: File) { setBusy(true); setErr(null); setR(null); setOk(false); try { setR(await analyzeMeal(await imageToBase64(f), hint)); } catch (e) { setErr(e instanceof AiError ? e.message : "Não foi possível analisar a imagem."); } setBusy(false); }
  const tot = r?.items.reduce((a, i) => ({ kcal: a.kcal + i.kcal, p: a.p + i.protein, c: a.c + i.carbs, f: a.f + i.fat }), { kcal: 0, p: 0, c: 0, f: 0 });
  return (
    <Card className="space-y-4"><SectionTitle>Análise de refeição por foto</SectionTitle><p className="text-sm text-muted">A IA estima alimentos, porções e macros. É uma <b>estimativa</b> — ajuste os gramas se souber.</p>
      <Input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Observação opcional (ex.: 150 g de arroz)" aria-label="Observação" /><CameraButton onFile={run} label={busy ? "Analisando…" : "Fotografar refeição"} />{err && <Notice kind="error">{err}</Notice>}
      {r && (r.items.length === 0 ? <Notice kind="warn">Não identifiquei alimentos nesta imagem.</Notice> : (<div className="space-y-3"><div className="flex items-center gap-2"><EstimateBadge>Estimativa · confiança {r.confidence}</EstimateBadge></div>
        <ul className="divide-y divide-line text-sm">{r.items.map((i, k) => <li key={k} className="flex items-center justify-between gap-3 py-2"><span><b>{i.name}</b>{i.grams != null && <span className="ml-2 text-muted">~{Math.round(i.grams)} g</span>}</span><span className="tnum text-right">{Math.round(i.kcal)} kcal<span className="block text-xs text-muted">P {Math.round(i.protein)} · C {Math.round(i.carbs)} · G {Math.round(i.fat)}</span></span></li>)}</ul>
        {tot && <p className="tnum text-sm font-bold">Total estimado: {Math.round(tot.kcal)} kcal · P {Math.round(tot.p)} g · C {Math.round(tot.c)} g · G {Math.round(tot.f)} g</p>}
        <Notice title="Como a IA estimou">{r.explanation}</Notice>
        <div className="flex flex-wrap gap-2"><Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)} className="h-11 max-w-44" aria-label="Refeição">{MEAL_SLOTS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select><Button onClick={async () => { await db.entries.bulkAdd(r.items.map((i) => ({ date: localDate(), meal, status: "consumed" as const, name: `${i.name} (foto)`, grams: i.grams ?? undefined, kcal: Math.round(i.kcal), protein: Math.round(i.protein * 10) / 10, carbs: Math.round(i.carbs * 10) / 10, fat: Math.round(i.fat * 10) / 10, fiber: i.fiber ?? 0, isEstimate: true, createdAt: Date.now() }))); setOk(true); }}>Registrar no diário</Button></div>{ok && <Notice kind="ok">Registrado como estimativa.</Notice>}</div>))}
    </Card>
  );
}
