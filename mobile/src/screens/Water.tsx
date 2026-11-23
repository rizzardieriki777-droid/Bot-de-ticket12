import { useLiveQuery } from "dexie-react-hooks";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { TrendChart } from "@/components/charts/TrendChart";
import { Card, PageHeader, SectionTitle, Stat } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/Progress";
import { dateRange, shortDayLabel } from "@/lib/dates";
import { db, localDate } from "../db";
import { WaterQuick } from "../components/WaterQuick";
import { useProfile } from "../lib/hooks";

export function Water() {
  const p = useProfile(); const today = localDate(); const [range, setRange] = useState(7);
  const logs = useLiveQuery(() => db.water.where("date").equals(today).reverse().sortBy("ts"), [today]) ?? [];
  const series = useLiveQuery(async () => { const days = dateRange(today, range); const all = await db.water.where("date").aboveOrEqual(days[0]!).toArray(); return days.map((d) => { const x = all.filter((w) => w.date === d); return { d, ml: x.length ? x.reduce((s, w) => s + w.ml, 0) : null }; }); }, [today, range]) ?? [];
  if (!p) return null;
  const total = logs.reduce((a, l) => a + l.ml, 0); const goal = p.waterGoalMl;
  const days = series.filter((s) => s.ml != null); const avg = days.length ? Math.round(days.reduce((a, s) => a + (s.ml ?? 0), 0) / days.length) : null;
  return (
    <div className="space-y-4"><PageHeader title="Hidratação" subtitle="A meta diária é editável em Configurações." />
      <Card><div className="flex items-center gap-6"><ProgressRing value={total} max={goal} size={130} label="Meta de água"><div className="tnum text-3xl font-black">{Math.round((total / goal) * 100)}%</div></ProgressRing><Stat label="Hoje" value={total.toLocaleString("pt-BR")} unit="ml" hint={`Meta: ${goal.toLocaleString("pt-BR")} ml`} /></div><div className="mt-5"><WaterQuick /></div></Card>
      <Card><SectionTitle action={<div className="inline-flex rounded-full border border-line bg-surface-2 p-1">{[7, 30].map((d) => <button key={d} onClick={() => setRange(d)} className={`rounded-full px-3 py-1 text-xs font-bold ${range === d ? "bg-brand text-ink" : "text-muted"}`}>{d} dias</button>)}</div>}>Histórico</SectionTitle>
        <TrendChart kind="bar" unit="ml" goal={goal} data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.ml }))} />{avg != null && <p className="mt-2 text-xs text-muted">Média nos dias com registro: <b className="tnum text-fg">{avg.toLocaleString("pt-BR")} ml</b></p>}</Card>
      <Card><SectionTitle>Registros de hoje</SectionTitle>{logs.length === 0 ? <p className="text-sm text-muted">Nenhum registro hoje.</p> : <ul className="divide-y divide-line">{logs.map((l) => <li key={l.id} className="flex items-center justify-between py-2.5 text-sm"><b className="tnum">{l.ml} ml</b><span className="flex items-center gap-3 text-muted">{new Date(l.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}<button aria-label="Remover" onClick={() => db.water.delete(l.id!)} className="p-1.5 hover:text-danger"><Trash2 className="size-4" /></button></span></li>)}</ul>}</Card>
    </div>
  );
}
