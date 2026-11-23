import { useLiveQuery } from "dexie-react-hooks";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { TrendChart } from "@/components/charts/TrendChart";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { addDays, shortDayLabel } from "@/lib/dates";
import { db, localDate, type Measurement } from "../db";
import { useProfile } from "../lib/hooks";

const FIELDS = [["waist", "Cintura"], ["abdomen", "Abdômen"], ["hip", "Quadril"], ["chest", "Peito"], ["arm", "Braços"], ["thigh", "Coxas"], ["calf", "Panturrilhas"]] as const;
const fmt = (n: number | null | undefined, d = 1) => (n == null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: d }));
const signed = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : ""}${fmt(n)}`);

export function Body() {
  const p = useProfile(); const today = localDate(); const [range, setRange] = useState(90);
  const all = useLiveQuery(() => db.measurements.orderBy("date").reverse().toArray(), []) ?? []; // mais recentes primeiro
  const [f, setF] = useState<Record<string, string>>({ date: today }); const [err, setErr] = useState<string | null>(null);
  const n = (k: string) => { const s = (f[k] ?? "").trim().replace(",", "."); return s === "" ? null : Number(s); };
  const cutoff = addDays(today, -range);
  const wpts = [...all].reverse().filter((m) => m.weightKg != null && m.date >= cutoff).map((m) => ({ label: shortDayLabel(m.date), value: m.weightKg }));
  const keys = ["weightKg", ...FIELDS.map(([k]) => k)] as const; const lab: Record<string, string> = { weightKg: "Peso (kg)", ...Object.fromEntries(FIELDS.map(([k, l]) => [k, `${l} (cm)`])) };
  const since = keys.map((k) => { const w = all.filter((m) => m[k as keyof Measurement] != null); const latest = w[0]?.[k as keyof Measurement] as number | undefined; const first = w.at(-1)?.[k as keyof Measurement] as number | undefined; return { k, first, latest, delta: w.length > 1 && first != null && latest != null ? Math.round((latest - first) * 10) / 10 : null }; });
  const past = (days: number) => { const c = addDays(today, -days); const w = all.filter((m) => m.weightKg != null); const l = w[0]; const pm = w.find((m) => m.date <= c && m !== l); return { delta: l && pm ? Math.round((l.weightKg! - pm.weightKg!) * 10) / 10 : null, on: pm?.date }; };
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    const vals = { weightKg: n("w"), waist: n("waist"), abdomen: n("abdomen"), hip: n("hip"), chest: n("chest"), arm: n("arm"), thigh: n("thigh"), calf: n("calf") };
    if (Object.values(vals).every((v) => v == null)) return setErr("Informe ao menos um valor.");
    if (Object.values(vals).some((v) => v != null && (Number.isNaN(v) || v <= 0 || v > 400))) return setErr("Valor inválido.");
    await db.measurements.add({ date: f.date || today, ...vals, note: f.note?.trim() || undefined }); setF({ date: today });
  }
  if (!p) return null;
  return (
    <div className="zv-stagger space-y-4"><header><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Zennvy Body</p><h1 className="mt-1 text-[2rem] font-black leading-none tracking-tight">Evolução<br />corporal</h1><p className="mt-2 text-sm text-muted">Pesagens e medidas — tudo vem dos seus registros.</p></header>
      <Card><SectionTitle action={<div className="flex gap-1">{[[30, "30d"], [90, "90d"], [365, "1 ano"], [3650, "Tudo"]].map(([d, l]) => <button key={d} onClick={() => setRange(d as number)} className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${range === d ? "bg-brand" : "text-muted"}`}>{l}</button>)}</div>}>Peso</SectionTitle><TrendChart data={wpts} unit="kg" decimals={1} domainPadding goal={p.goalWeightKg} height={200} accent="var(--c-body)" /></Card>
      <Card><SectionTitle>Novo registro</SectionTitle><form className="space-y-3" onSubmit={save}><div className="grid grid-cols-2 gap-3"><Field label="Data" htmlFor="d"><Input id="d" type="date" max={today} value={f.date ?? today} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field><Field label="Peso (kg)" htmlFor="w"><Input id="w" inputMode="decimal" value={f.w ?? ""} onChange={(e) => setF({ ...f, w: e.target.value })} /></Field>{FIELDS.map(([k, l]) => <Field key={k} label={`${l} (cm)`} htmlFor={k}><Input id={k} inputMode="decimal" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}</div><Field label="Nota" htmlFor="nt"><Textarea id="nt" className="min-h-16" value={f.note ?? ""} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>{err && <Notice kind="error">{err}</Notice>}<Button type="submit">Registrar</Button></form></Card>
      <Card><SectionTitle>Comparação</SectionTitle>{all.length < 2 ? <EmptyState title="Registre ao menos duas vezes" description="Veja quanto mudou desde o início." /> : <><table className="w-full text-sm"><thead><tr className="text-left text-[11px] uppercase text-muted"><th className="pb-2">Métrica</th><th className="pb-2 text-right">Início</th><th className="pb-2 text-right">Atual</th><th className="pb-2 text-right">Δ</th></tr></thead><tbody className="divide-y divide-line">{since.filter((s) => s.latest != null).map((s) => <tr key={s.k}><td className="py-2 font-medium">{lab[s.k]}</td><td className="tnum py-2 text-right text-muted">{fmt(s.first)}</td><td className="tnum py-2 text-right">{fmt(s.latest)}</td><td className="tnum py-2 text-right font-bold">{signed(s.delta)}</td></tr>)}</tbody></table>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">{([["Últimos 30 dias", past(30)], ["Últimos 90 dias", past(90)]] as const).map(([t, c]) => <div key={t} className="rounded-xl bg-surface-2 p-3"><p className="text-[11px] font-bold uppercase text-muted">{t}</p><p className="tnum mt-1 text-xl font-black">{c.delta != null ? `${signed(c.delta)} kg` : "—"}</p>{c.on && <p className="text-xs text-muted">vs. {new Date(`${c.on}T12:00:00`).toLocaleDateString("pt-BR")}</p>}</div>)}</div></>}</Card>
      <Card><SectionTitle>Histórico</SectionTitle><ul className="divide-y divide-line text-sm">{all.slice(0, 40).map((m) => { const ex = FIELDS.filter(([k]) => m[k] != null).map(([k, l]) => `${l} ${fmt(m[k])}`); return <li key={m.id} className="flex items-center justify-between gap-3 py-2.5"><div><p className="font-semibold">{new Date(`${m.date}T12:00:00`).toLocaleDateString("pt-BR")}{m.weightKg != null && <span className="tnum ml-3">{fmt(m.weightKg)} kg</span>}</p>{(ex.length > 0 || m.note) && <p className="text-xs text-muted">{[...ex, m.note].filter(Boolean).join(" · ")}</p>}</div><button aria-label="Remover" onClick={() => db.measurements.delete(m.id!)} className="p-1.5 text-muted hover:text-danger"><Trash2 className="size-4" /></button></li>; })}</ul></Card>
    </div>
  );
}
