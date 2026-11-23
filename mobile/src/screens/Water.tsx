import { useLiveQuery } from "dexie-react-hooks";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { TrendChart } from "@/components/charts/TrendChart";
import { Card, SectionTitle } from "@/components/ui/Card";
import { CountUp } from "@/components/ui/CountUp";
import { dateRange, shortDayLabel } from "@/lib/dates";
import { db, localDate } from "../db";
import { WaterQuick } from "../components/WaterQuick";
import { useProfile } from "../lib/hooks";
import { Chip, Photo, WaterGlass } from "../ui";

export function Water() {
  const p = useProfile(); const today = localDate(); const [range, setRange] = useState(7);
  const logs = useLiveQuery(() => db.water.where("date").equals(today).reverse().sortBy("ts"), [today]) ?? [];
  const series = useLiveQuery(async () => { const days = dateRange(today, range); const all = await db.water.where("date").aboveOrEqual(days[0]!).toArray(); return days.map((d) => { const x = all.filter((w) => w.date === d); return { d, ml: x.length ? x.reduce((s, w) => s + w.ml, 0) : null }; }); }, [today, range]) ?? [];
  if (!p) return null;
  const total = logs.reduce((a, l) => a + l.ml, 0); const goal = p.waterGoalMl; const left = Math.max(0, goal - total);
  const days = series.filter((s) => s.ml != null); const avg = days.length ? Math.round(days.reduce((a, s) => a + (s.ml ?? 0), 0) / days.length) : null;
  return (
    <div className="zv-stagger space-y-4">
      <section className="relative isolate overflow-hidden rounded-[28px] border border-line p-5 text-white shadow-[var(--zv-shadow)]">
        <Photo name="water" tint="from-sky-500/60 to-indigo-600/60" className="absolute inset-0 -z-10" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#06101f]/55 via-[#06101f]/65 to-[#06101f]/90" aria-hidden />
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/70">Hidratação</p>
        <div className="mt-3 flex items-center gap-6"><WaterGlass pct={total / goal} height={200} />
          <div><p className="tnum text-5xl font-black leading-none"><CountUp value={total} /><span className="ml-1 text-lg font-semibold text-white/70">ml</span></p><p className="mt-2 text-sm text-white/80">Meta: {goal.toLocaleString("pt-BR")} ml</p><p className="mt-1 text-sm font-bold text-sky-300">{left > 0 ? `Faltam ${left.toLocaleString("pt-BR")} ml` : "Meta batida! 🎉"}</p></div></div>
      </section>
      <Card><SectionTitle>Adicionar</SectionTitle><WaterQuick /></Card>
      <Card><SectionTitle action={<div className="flex gap-1.5">{[7, 30].map((d) => <Chip key={d} active={range === d} onClick={() => setRange(d)}>{d} dias</Chip>)}</div>}>Histórico</SectionTitle>
        <TrendChart kind="bar" unit="ml" goal={goal} accent="var(--c-water)" data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.ml }))} />{avg != null && <p className="mt-2 text-xs text-muted">Média nos dias com registro: <b className="tnum text-fg">{avg.toLocaleString("pt-BR")} ml</b></p>}</Card>
      <Card><SectionTitle>Registros de hoje</SectionTitle>{logs.length === 0 ? <p className="text-sm text-muted">Nenhum registro hoje.</p> : <ul className="divide-y divide-line">{logs.map((l) => <li key={l.id} className="flex items-center justify-between py-2.5 text-sm"><b className="tnum">{l.ml} ml</b><span className="flex items-center gap-3 text-muted">{new Date(l.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}<button aria-label="Remover" onClick={() => db.water.delete(l.id!)} className="p-1.5 hover:text-danger"><Trash2 className="size-4" /></button></span></li>)}</ul>}</Card>
    </div>
  );
}
