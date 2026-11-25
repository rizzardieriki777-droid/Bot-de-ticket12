import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Ruler, Scale, Trash2 } from "lucide-react";
import { useState } from "react";
import { addDays } from "@/lib/dates";
import { Button } from "../ds/Button";
import { Card, EmptyState, Eyebrow, PageHeader, SectionHead } from "../ds/Card";
import { Field, Input, Textarea } from "../ds/Form";
import { Notice } from "../ds/Notice";
import { ProgressRing } from "../ds/Progress";
import { LineTrend, Spark } from "../ds/charts";
import { db, localDate, type Measurement } from "../db";
import { useProfile } from "../lib/hooks";
import { Sheet } from "../components/Sheet";
import { Segmented } from "../ui";

const FIELDS = [["waist", "Cintura"], ["abdomen", "Abdômen"], ["hip", "Quadril"], ["chest", "Peito"], ["arm", "Braços"], ["thigh", "Coxas"], ["calf", "Panturrilhas"]] as const;
type MKey = (typeof FIELDS)[number][0];
const fmt = (n: number | null | undefined, d = 1) => (n == null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: d === 1 && Math.round(n) !== n ? 1 : 0 }));
const signed = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))}`);
const r1 = (n: number) => Math.round(n * 10) / 10;
const RANGES = [{ value: 30, label: "30d" }, { value: 90, label: "90d" }, { value: 365, label: "1 ano" }, { value: 0, label: "Tudo" }];

export function Body() {
  const p = useProfile(); const today = localDate(); const [range, setRange] = useState(90); const [form, setForm] = useState(false); const [more, setMore] = useState(false);
  const all = useLiveQuery(() => db.measurements.orderBy("date").reverse().toArray(), []) ?? []; // mais recentes primeiro
  const [f, setF] = useState<Record<string, string>>({ date: today }); const [err, setErr] = useState<string | null>(null);
  const n = (k: string) => { const s = (f[k] ?? "").trim().replace(",", "."); return s === "" ? null : Number(s); };
  if (!p) return null;

  const weights = all.filter((m) => m.weightKg != null);
  const chrono = [...weights].reverse();
  const current = weights[0]?.weightKg ?? p.startWeightKg;
  const start = p.startWeightKg; const goal = p.goalWeightKg;
  const change = r1(current - start);
  const toGoal = goal != null ? r1(goal - current) : null;
  const progress = goal != null && start !== goal ? Math.max(0, Math.min(1, (start - current) / (start - goal))) : null;
  const towardGoal = goal == null ? change <= 0 : Math.abs(current - goal) <= Math.abs(start - goal);
  const cutoff = range ? addDays(today, -range) : "0000";
  const inRange = chrono.filter((m) => m.date >= cutoff).map((m) => ({ date: m.date, value: m.weightKg! }));
  const past = (days: number) => { const c = addDays(today, -days); const l = weights[0]; const pm = weights.find((m) => m.date <= c && m !== l); return { delta: l && pm ? r1(l.weightKg! - pm.weightKg!) : null, on: pm?.date }; };
  const meas = FIELDS.map(([k, l]) => { const v = [...all].reverse().filter((m) => m[k] != null).map((m) => ({ date: m.date, v: m[k] as number })); return { k, l, series: v, now: v.at(-1)?.v ?? null, first: v[0]?.v ?? null }; }).filter((m) => m.now != null);
  const shown = more ? all : all.slice(0, 8);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    const vals = { weightKg: n("w"), waist: n("waist"), abdomen: n("abdomen"), hip: n("hip"), chest: n("chest"), arm: n("arm"), thigh: n("thigh"), calf: n("calf") };
    if (Object.values(vals).every((v) => v == null)) return setErr("Informe ao menos um valor.");
    if (Object.values(vals).some((v) => v != null && (Number.isNaN(v) || v <= 0 || v > 400))) return setErr("Valor inválido.");
    await db.measurements.add({ date: f.date || today, ...vals, note: f.note?.trim() || undefined }); setF({ date: today }); setForm(false);
  }

  return (
    <div className="zv-stagger space-y-5">
      <PageHeader eyebrow="Evolução corporal" title="Sua evolução" subtitle="Pesagens e medidas — tudo vem dos seus registros." action={<Button size="sm" onClick={() => setForm(true)}><Plus className="size-4" strokeWidth={2.2} aria-hidden />Registrar</Button>} />

      {/* ── resumo ── */}
      <Card tone="lav">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Eyebrow color="var(--d-body)">Peso atual</Eyebrow>
            <p className="t-num mt-3 text-[52px]">{fmt(current)}<span className="t-unit ml-1.5 text-[18px]">kg</span></p>
            <p className="mt-2 text-[12px] text-muted">{weights[0] ? `Registrado em ${new Date(`${weights[0].date}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}` : "Peso informado no cadastro"}</p>
          </div>
          {progress != null && (
            <ProgressRing value={progress} max={1} size={76} stroke={6} accent="var(--d-body)" label={`${Math.round(progress * 100)}% do caminho até a meta`}>
              <div><p className="t-num text-[17px]">{Math.round(progress * 100)}<span className="text-[10px]">%</span></p><p className="text-[9px] font-medium uppercase tracking-wider text-muted">da meta</p></div>
            </ProgressRing>
          )}
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-2">
          {([["Inicial", `${fmt(start)}`, "kg", ""], ["Variação", signed(change), "kg", change === 0 ? "" : towardGoal ? "text-ok" : "text-warn"], ["Meta", goal != null ? fmt(goal) : "—", goal != null ? "kg" : "", ""]] as const).map(([l, v, u, c]) => (
            <div key={l} className="zv-well px-3 py-2.5"><dt className="text-[11px] font-medium text-muted">{l}</dt><dd className={`t-num mt-1 text-[19px] ${c}`}>{v}{u && <span className="t-unit ml-0.5 text-[10px]">{u}</span>}</dd></div>
          ))}
        </dl>
        {goal != null && (
          <div className="mt-5">
            <div className="relative h-2">
              <div className="zv-blade-bar absolute inset-0 bg-surface-3" />
              <div className="zv-blade-fill absolute inset-y-0 left-0 bg-body transition-[width] duration-700" style={{ width: `${(progress ?? 0) * 100}%` }} />
              <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[var(--zv-surface)] bg-fg" style={{ left: `${Math.min(97, Math.max(3, (progress ?? 0) * 100))}%` }} aria-hidden />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-muted"><span>Início · {fmt(start)} kg</span><span>{toGoal === 0 ? "Meta atingida" : `${fmt(Math.abs(toGoal!))} kg para a meta`}</span></div>
          </div>
        )}
      </Card>

      {/* ── tendência ── */}
      <section>
        <SectionHead title="Tendência do peso" color="var(--d-body)" />
        <Card>
          <Segmented value={range} onChange={setRange} options={RANGES} className="mb-4" />
          <LineTrend points={inRange} goal={goal} start={start} unit="kg" color="var(--d-body)" height={inRange.length > 1 ? 188 : 120}
            emptyText={weights.length ? "Nenhuma pesagem neste período. Escolha um intervalo maior." : "Registre seu peso para ver a tendência."} />
          {weights.length > inRange.length && inRange.length < 2 && weights.length >= 2 && <button onClick={() => setRange(0)} className="mt-2 text-[12px] font-semibold text-accent">Ver todo o histórico ({weights.length} pesagens)</button>}
          {weights.length >= 2 && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {([["30 dias", past(30)], ["90 dias", past(90)]] as const).map(([t, c]) => (
                <div key={t} className="zv-well px-3 py-2.5"><p className="text-[11px] font-medium text-muted">Últimos {t}</p><p className="t-num mt-1 text-[18px]">{c.delta != null ? <>{signed(c.delta)}<span className="t-unit ml-0.5 text-[10px]">kg</span></> : "—"}</p>{c.on && <p className="text-[10.5px] text-faint">vs. {new Date(`${c.on}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}</p>}</div>
              ))}
            </div>
          )}
        </Card>
      </section>

      {/* ── medidas ── */}
      <section>
        <SectionHead title="Medidas corporais" color="var(--zv-pink)" />
        {meas.length === 0 ? <Card><EmptyState icon={Ruler} title="Sem medidas registradas" description="Cintura, abdômen, quadril e outras medidas mostram mudanças que a balança não vê." action={<Button size="sm" variant="secondary" onClick={() => setForm(true)}>Registrar medidas</Button>} /></Card> : (
          <div className="grid grid-cols-2 gap-3">
            {meas.map((m, i) => { const d = m.series.length > 1 ? r1(m.now! - m.first!) : null; return (
              <Card key={m.k} className={`p-4 ${i === meas.length - 1 && meas.length % 2 === 1 ? "col-span-2" : ""}`}>
                <p className="text-[12px] font-medium text-muted">{m.l}</p>
                <p className="t-num mt-2 text-[24px]">{fmt(m.now)}<span className="t-unit ml-0.5 text-[11px]">cm</span></p>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <span className={`tnum text-[11px] font-semibold ${d == null || d === 0 ? "text-faint" : d < 0 ? "text-ok" : "text-warn"}`}>{d == null ? "1 registro" : `${signed(d)} cm`}</span>
                  <Spark values={m.series.map((s) => s.v)} color="var(--d-food)" width={56} height={20} />
                </div>
              </Card>); })}
          </div>
        )}
      </section>

      {/* ── histórico ── */}
      <section>
        <SectionHead title="Histórico" />
        <Card className="p-0">
          {all.length === 0 ? <EmptyState icon={Scale} title="Nenhum registro" description="Toque em Registrar para começar." /> : <>
            <ul className="zv-list">
              {shown.map((m, i) => { const prevW = all.slice(i + 1).find((x) => x.weightKg != null)?.weightKg; const dW = m.weightKg != null && prevW != null ? r1(m.weightKg - prevW) : null; const ex = FIELDS.filter(([k]) => m[k as MKey] != null).map(([k, l]) => `${l} ${fmt(m[k as MKey])}`); const dt = new Date(`${m.date}T12:00:00`); return (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-11 shrink-0 text-center"><p className="t-num text-[18px]">{dt.getDate()}</p><p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{dt.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</p></div>
                  <div className="min-w-0 flex-1">
                    {m.weightKg != null ? <p className="text-[14px] font-semibold"><span className="tnum">{fmt(m.weightKg)} kg</span>{dW != null && dW !== 0 && <span className={`tnum ml-2 text-[12px] font-medium ${(goal != null ? (goal < m.weightKg ? dW < 0 : dW > 0) : dW < 0) ? "text-ok" : "text-warn"}`}>{signed(dW)}</span>}</p> : <p className="text-[14px] font-semibold">Medidas</p>}
                    {(ex.length > 0 || m.note) && <p className="truncate text-[12px] text-muted">{[...ex, m.note].filter(Boolean).join(" · ")}</p>}
                  </div>
                  <button aria-label={`Remover registro de ${dt.toLocaleDateString("pt-BR")}`} onClick={() => { if (window.confirm("Remover este registro?")) void db.measurements.delete(m.id!); }} className="zv-press grid size-9 shrink-0 place-items-center rounded-[10px] text-faint hover:bg-surface-2 hover:text-danger"><Trash2 className="size-4" strokeWidth={1.75} /></button>
                </li>); })}
            </ul>
            {all.length > 8 && <button onClick={() => setMore(!more)} className="w-full border-t border-line py-3 text-[13px] font-semibold text-accent">{more ? "Mostrar menos" : `Mostrar todos (${all.length})`}</button>}
          </>}
        </Card>
      </section>

      <Sheet open={form} onClose={() => setForm(false)} title="Novo registro">
        <form className="space-y-4" onSubmit={save}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Data" htmlFor="d"><Input id="d" type="date" max={today} value={f.date ?? today} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Peso (kg)" htmlFor="w"><Input id="w" inputMode="decimal" placeholder={fmt(current)} value={f.w ?? ""} onChange={(e) => setF({ ...f, w: e.target.value })} /></Field>
          </div>
          <div><p className="mb-2 text-[12px] font-semibold text-muted">Medidas (cm) · opcional</p>
            <div className="grid grid-cols-2 gap-3">{FIELDS.map(([k, l]) => <Field key={k} label={l} htmlFor={k}><Input id={k} inputMode="decimal" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}</div></div>
          <Field label="Nota" htmlFor="nt"><Textarea id="nt" className="min-h-16" value={f.note ?? ""} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          {err && <Notice kind="error">{err}</Notice>}
          <Button type="submit" size="lg" className="w-full">Salvar registro</Button>
        </form>
      </Sheet>
    </div>
  );
}

export type { Measurement };
