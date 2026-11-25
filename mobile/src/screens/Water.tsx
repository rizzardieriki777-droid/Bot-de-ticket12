import { useLiveQuery } from "dexie-react-hooks";
import { Droplet, Trash2 } from "lucide-react";
import { useState } from "react";
import { CountUp } from "@/components/ui/CountUp";
import { dateRange } from "@/lib/dates";
import { Card, EmptyState, Eyebrow, PageHeader, SectionHead } from "../ds/Card";
import { BladeMeter } from "../ds/Progress";
import { Bars } from "../ds/charts";
import { db, localDate } from "../db";
import { WaterQuick } from "../components/WaterQuick";
import { useProfile } from "../lib/hooks";
import { Segmented } from "../ui";

const DOW = ["D", "S", "T", "Q", "Q", "S", "S"];

export function Water() {
  const p = useProfile(); const today = localDate(); const [range, setRange] = useState(7);
  const logs = useLiveQuery(() => db.water.where("date").equals(today).reverse().sortBy("ts"), [today]) ?? [];
  const series = useLiveQuery(async () => { const days = dateRange(today, range); const all = await db.water.where("date").aboveOrEqual(days[0]!).toArray(); return days.map((d) => { const x = all.filter((w) => w.date === d); return { d, ml: x.length ? x.reduce((s, w) => s + w.ml, 0) : null }; }); }, [today, range]) ?? [];
  if (!p) return null;
  const total = logs.reduce((a, l) => a + l.ml, 0); const goal = p.waterGoalMl; const left = Math.max(0, goal - total);
  const days = series.filter((s) => s.ml != null); const avg = days.length ? Math.round(days.reduce((a, s) => a + (s.ml ?? 0), 0) / days.length) : null;
  const hit = series.filter((s) => (s.ml ?? 0) >= goal).length;
  const label = (d: string, i: number) => (range === 7 ? DOW[new Date(`${d}T12:00:00`).getDay()]! : i % 5 === 4 || i === series.length - 1 ? String(Number(d.slice(8))) : "");
  return (
    <div className="zv-stagger space-y-5">
      <PageHeader back={{ to: "/plano", label: "Nutrição" }} eyebrow="Cuidados" title="Hidratação" />
      <Card className="zv-hero" style={{ background: "radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--zv-aqua) 12%, transparent) 0%, transparent 55%), var(--zv-surface)" }}>
        <Eyebrow color="var(--d-water)">Hoje</Eyebrow>
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="t-num text-[52px]"><CountUp value={total / 1000} decimals={2} /><span className="t-unit ml-1.5 text-[16px]">L</span></p>
          <p className="pb-1.5 text-right text-[12px] text-muted">meta<b className="t-num block text-[17px] text-fg">{(goal / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L</b></p>
        </div>
        <BladeMeter value={total} max={goal} n={10} className="mt-4 h-3" label="Meta de água" />
        <p className="mt-2.5 text-[13px] font-medium">{left > 0 ? <>Faltam <span className="tnum">{left.toLocaleString("pt-BR")}</span> ml</> : <span className="text-accent">Meta de hoje batida</span>}</p>
        <div className="zv-hair my-4" />
        <WaterQuick />
      </Card>

      <section>
        <SectionHead title="Histórico" color="var(--d-water)" action={<Segmented value={range} onChange={setRange} className="!p-0.5 [&>button]:!px-2.5 [&>button]:!py-1 [&>button]:!text-[11.5px]" options={[{ value: 7, label: "7 dias" }, { value: 30, label: "30 dias" }]} />} />
        <Card>
          <Bars data={series.map((s, i) => ({ label: label(s.d, i), value: s.ml, highlight: s.d === today }))} unit="ml" goal={goal} color="var(--d-water)" height={150} showValues={range === 7 ? "highlight" : "none"} />
          {avg != null && <div className="mt-4 grid grid-cols-2 gap-2"><div className="zv-well px-3 py-2.5"><p className="text-[11px] font-medium text-muted">Média (dias com registro)</p><p className="t-num mt-1 text-[18px]">{avg.toLocaleString("pt-BR")}<span className="t-unit ml-0.5 text-[10px]">ml</span></p></div><div className="zv-well px-3 py-2.5"><p className="text-[11px] font-medium text-muted">Dias na meta</p><p className="t-num mt-1 text-[18px]">{hit}<span className="t-unit ml-0.5 text-[10px]">de {series.length}</span></p></div></div>}
        </Card>
      </section>

      <section>
        <SectionHead title="Registros de hoje" />
        <Card className="p-0">{logs.length === 0 ? <EmptyState compact icon={Droplet} title="Nenhum registro hoje" description="Use os atalhos acima para registrar." /> : <ul className="zv-list">{logs.map((l) => <li key={l.id} className="flex items-center gap-3 px-4 py-2.5"><span className="zv-blade h-3 w-1.5 bg-water" aria-hidden /><b className="tnum flex-1 text-[14px]">{l.ml.toLocaleString("pt-BR")} ml</b><span className="tnum text-[12px] text-muted">{new Date(l.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span><button aria-label={`Remover ${l.ml} ml`} onClick={() => db.water.delete(l.id!)} className="zv-press grid size-9 place-items-center rounded-[10px] text-faint hover:text-danger"><Trash2 className="size-4" strokeWidth={1.75} /></button></li>)}</ul>}</Card>
      </section>
    </div>
  );
}
