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
import { Chip, WaterGlass } from "../ui";

export function Water() {
  const p = useProfile(); const today = localDate(); const [range, setRange] = useState(7);
  const logs = useLiveQuery(() => db.water.where("date").equals(today).reverse().sortBy("ts"), [today]) ?? [];
  const series = useLiveQuery(async () => { const days = dateRange(today, range); const all = await db.water.where("date").aboveOrEqual(days[0]!).toArray(); return days.map((d) => { const x = all.filter((w) => w.date === d); return { d, ml: x.length ? x.reduce((s, w) => s + w.ml, 0) : null }; }); }, [today, range]) ?? [];
  if (!p) return null;
  const total = logs.reduce((a, l) => a + l.ml, 0); const goal = p.waterGoalMl; const left = Math.max(0, goal - total);
  const days = series.filter((s) => s.ml != null); const avg = days.length ? Math.round(days.reduce((a, s) => a + (s.ml ?? 0), 0) / days.length) : null;
  return (
    <div className="zv-stagger space-y-4">
      <Card tone="lav" className="p-5">
        <h1 className="text-[28px] font-semibold leading-tight">Hidratação</h1>
        <div className="mt-4 flex items-center gap-6"><WaterGlass pct={total / goal} height={190} />
          <div><p className="tnum text-5xl font-bold leading-none"><CountUp value={total} /><span className="ml-1 text-xl font-medium text-black/60">ml</span></p><p className="mt-2 text-[15px] text-black/70">Meta: {goal.toLocaleString("pt-BR")} ml</p><p className="mt-1 text-[15px] font-semibold">{left > 0 ? `Faltam ${left.toLocaleString("pt-BR")} ml` : "Meta batida! 🎉"}</p></div></div>
      </Card>
      <Card><SectionTitle>Adicionar</SectionTitle><WaterQuick /></Card>
      <Card><SectionTitle action={<div className="flex gap-1.5">{[7, 30].map((d) => <Chip key={d} active={range === d} onClick={() => setRange(d)}>{d} dias</Chip>)}</div>}>Histórico</SectionTitle>
        <TrendChart kind="bar" unit="ml" goal={goal} accent="var(--c-water)" data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.ml }))} />{avg != null && <p className="mt-2 text-xs text-muted">Média nos dias com registro: <b className="tnum text-fg">{avg.toLocaleString("pt-BR")} ml</b></p>}</Card>
      <Card><SectionTitle>Registros de hoje</SectionTitle>{logs.length === 0 ? <p className="text-sm text-muted">Nenhum registro hoje.</p> : <ul className="divide-y divide-line">{logs.map((l) => <li key={l.id} className="flex items-center justify-between py-2.5 text-sm"><b className="tnum">{l.ml} ml</b><span className="flex items-center gap-3 text-muted">{new Date(l.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}<button aria-label="Remover" onClick={() => db.water.delete(l.id!)} className="p-1.5 hover:text-danger"><Trash2 className="size-4" /></button></span></li>)}</ul>}</Card>
    </div>
  );
}
