import { useLiveQuery } from "dexie-react-hooks";
import { Activity, BookOpen, Droplet, Flame, Grid2x2, Pencil, Plus, Settings as Cog, Sparkles, Sun, Moon, Pill, Utensils } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MacroDonut } from "@/components/charts/MacroDonut";
import { TrendChart } from "@/components/charts/TrendChart";
import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, SectionTitle } from "@/components/ui/Card";
import { CountUp } from "@/components/ui/CountUp";
import { Field, Input } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/Progress";
import { addDays, dateRange, shortDayLabel } from "@/lib/dates";
import { formatDuration, formatKm } from "@/modules/activity/geo";
import { db, localDate, TYPE_ACT } from "../db";
import { consumed } from "../lib/data";
import { useEntries, useProfile, useWaterTotal } from "../lib/hooks";
import { Sheet } from "../components/Sheet";
import { DotsGridIcon, IconTile, RoundBtn, RunnerArt } from "../ui";

const DOW = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
/** Semana (segunda → domingo) que contém `iso`. */
function weekOf(iso: string): string[] {
  const d = new Date(`${iso}T12:00:00`); const back = (d.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(iso, i - back));
}
const kg = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const L = (ml: number) => (ml / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export function Dashboard() {
  const nav = useNavigate();
  const profile = useProfile();
  const today = localDate();
  const [date, setDate] = useState(today);
  const [menu, setMenu] = useState(false); const [weightSheet, setWeightSheet] = useState(false);
  const [wInput, setWInput] = useState(""); const [wErr, setWErr] = useState<string | null>(null);
  const entries = useEntries(date) ?? [];
  const water = useWaterTotal(date) ?? 0;
  const measures = useLiveQuery(() => db.measurements.orderBy("date").toArray(), []) ?? [];
  const acts = useLiveQuery(() => db.activities.orderBy("startedAt").reverse().limit(3).toArray(), []) ?? [];
  const series = useLiveQuery(async () => {
    const days = dateRange(today, 7); const start = days[0]!;
    const [es, as] = await Promise.all([db.entries.where("date").aboveOrEqual(start).toArray(), db.activities.where("startedAt").aboveOrEqual(start).toArray()]);
    return days.map((d) => {
      const e = es.filter((x) => x.date === d && x.status === "consumed"); const a = as.filter((x) => x.started_at.slice(0, 10) === d);
      return { d, kcal: e.length ? Math.round(e.reduce((s, x) => s + x.kcal, 0)) : null, km: a.length ? Math.round(a.reduce((s, x) => s + Number(x.distance_m), 0) / 10) / 100 : null };
    });
  }, [today]) ?? [];
  const week = useMemo(() => weekOf(today), [today]);
  if (!profile) return null;

  const goals = profile.goals; const eaten = consumed(entries);
  const withW = measures.filter((m) => m.weightKg != null);
  const weight = [...withW].reverse().find((m) => m.date <= date)?.weightKg ?? profile.startWeightKg;
  const start = profile.startWeightKg, goalW = profile.goalWeightKg; const delta = weight - start;
  const towardGoal = goalW == null ? delta <= 0 : Math.abs(weight - goalW) <= Math.abs(start - goalW);
  const wpts = withW.filter((m) => m.date >= addDays(today, -89)).map((m) => ({ label: shortDayLabel(m.date), value: m.weightKg }));
  const first = profile.name.split(" ")[0];
  const theme = typeof document !== "undefined" ? document.documentElement.getAttribute("data-theme") : "dark";
  const macros = [
    { label: "Proteínas", g: eaten.protein, kcal: eaten.protein * 4, color: "#bfa3fc" },
    { label: "Carboidratos", g: eaten.carbs, kcal: eaten.carbs * 4, color: "#dcf04a" },
    { label: "Gorduras", g: eaten.fat, kcal: eaten.fat * 9, color: "#f9d4f4" },
  ];
  // medidas: último valor vs. valor anterior de cada medida
  const MEAS = [["waist", "Cintura"], ["abdomen", "Abdômen"], ["hip", "Quadril"], ["chest", "Peito"], ["arm", "Braços"], ["thigh", "Coxas"], ["calf", "Panturrilhas"]] as const;
  const measRows = MEAS.map(([k, l]) => { const v = [...measures].reverse().filter((m) => m[k] != null); return v.length ? { l, now: v[0]![k]!, prev: v[1]?.[k] ?? null } : null; }).filter(Boolean) as { l: string; now: number; prev: number | null }[];

  async function saveWeight() {
    const n = Number(wInput.replace(",", ".")); if (!(n >= 25 && n <= 400)) return setWErr("Peso entre 25 e 400 kg.");
    await db.measurements.add({ date: today, weightKg: n }); setWInput(""); setWErr(null); setWeightSheet(false); setDate(today);
  }

  return (
    <div className="zv-stagger space-y-4">
      <header className="flex items-center justify-between">
        <ZennvyLogo size={34} />
        <RoundBtn label="Menu de atalhos" onClick={() => setMenu(true)} className="bg-transparent"><DotsGridIcon className="size-6" /></RoundBtn>
      </header>

      <div><h1 className="text-[28px] font-semibold leading-tight">Olá, {first}</h1><p className="text-[15px] text-muted">Acompanhe sua evolução</p></div>

      <div role="tablist" aria-label="Dias da semana" className="grid grid-cols-7 text-center">
        {week.map((d, i) => { const sel = d === date; const future = d > today; return (
          <button key={d} role="tab" aria-selected={sel} disabled={future} onClick={() => setDate(d)} className={`flex flex-col items-center gap-1.5 transition disabled:opacity-35 ${sel ? "" : "active:scale-90"}`}>
            <span className={`text-[13px] ${sel ? "font-semibold text-accent" : ""}`}>{DOW[i]}</span>
            <span className={`tnum grid size-11 place-items-center rounded-full text-[17px] font-medium transition ${sel ? "bg-lime text-ink" : ""}`}>{Number(d.slice(8))}</span>
          </button>); })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card tone="lime" className="relative min-h-[170px] overflow-hidden">
          <p className="text-[17px] font-semibold">Seu progresso</p>
          <p className="tnum mt-3 text-[44px] font-bold leading-none"><CountUp value={weight} decimals={1} /> <span className="text-[26px] font-semibold">kg</span></p>
          <p className="mt-3 flex items-center gap-2 text-[17px] font-medium"><span aria-hidden className={`inline-block size-0 border-x-[7px] border-x-transparent ${delta <= 0 ? "border-t-[11px] border-t-ok" : "border-b-[11px] border-b-danger"}`} style={{ borderTopColor: delta <= 0 ? (towardGoal ? "#1f9d55" : "#d92d20") : undefined, borderBottomColor: delta > 0 ? (towardGoal ? "#1f9d55" : "#d92d20") : undefined }} /><span className="tnum">{delta > 0 ? "+" : ""}{kg(delta)} kg</span></p>
          <button aria-label="Registrar peso" onClick={() => setWeightSheet(true)} className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-black/15 transition active:scale-90"><Pencil className="size-[18px]" aria-hidden /></button>
          <RunnerArt className="pointer-events-none absolute -bottom-1 right-3 h-[118px] w-[118px] text-black/85" />
          {goalW != null && <p className="mt-2 text-sm text-black/65">Meta: <b className="tnum text-black">{kg(goalW)} kg</b></p>}
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card tone="lav" className="p-4"><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-[17px] font-semibold"><Droplet className="size-6 text-[#2d9cdb]" aria-hidden />Água</span><button aria-label="Adicionar 250 ml" onClick={() => db.water.add({ date: localDate(), ts: Date.now(), ml: 250 })} className="grid size-8 place-items-center rounded-full bg-black/10 transition active:scale-90"><Plus className="size-4" aria-hidden /></button></div>
            <Link to="/water" className="mt-3 block"><p className="tnum text-[26px] font-bold leading-none"><CountUp value={water / 1000} decimals={1} /> <span className="text-sm font-medium text-black/70">L / {L(profile.waterGoalMl)} L</span></p><ProgressBar value={water} max={profile.waterGoalMl} thick className="mt-4 bg-black/15" label="Meta de água" /></Link></Card>
          <Card tone="lav" className="p-4"><Link to="/diary" className="block"><span className="flex items-center gap-2 text-[17px] font-semibold"><Flame className="size-6 text-black/70" aria-hidden />Calorias</span>
            <p className="tnum mt-3 text-[26px] font-bold leading-none"><CountUp value={Math.round(eaten.kcal)} /> <span className="text-sm font-medium text-black/70">{goals ? `/ ${goals.kcal.toLocaleString("pt-BR")} kcal` : "kcal"}</span></p><ProgressBar value={eaten.kcal} max={goals?.kcal ?? 0} thick className="mt-4 bg-black/15" label="Meta de calorias" /></Link></Card>
        </div>
      </div>

      <Card className="flex items-center justify-between gap-4">
        <div className="space-y-4">{macros.map((m) => (<div key={m.label} className="flex items-center gap-3 whitespace-nowrap"><span className="size-4 shrink-0 rounded-full" style={{ background: m.color }} aria-hidden /><span className="min-w-[98px] text-[15px] font-medium">{m.label}</span><span className="tnum text-[15px] font-medium">{Math.round(m.g)} g</span></div>))}</div>
        <MacroDonut size={132} thickness={26} segments={macros.map((m) => ({ label: m.label, value: m.kcal, color: m.color }))} center={<div><div className="tnum text-[28px] font-bold leading-none"><CountUp value={Math.round(eaten.kcal)} /></div><div className="mt-0.5 text-sm">kcal</div></div>} />
      </Card>
      {goals?.source === "estimated" && <p className="-mt-2 px-1 text-xs text-muted">Metas estimadas (Mifflin‑St Jeor). Com nutricionista, ajuste em Perfil.</p>}

      <Card>
        <SectionTitle action={<Link to="/body" className="text-sm font-medium text-accent">Ver tudo</Link>}>Medidas corporais</SectionTitle>
        {measRows.length === 0 ? <EmptyState title="Sem medidas registradas" description="Registre cintura, abdômen, quadril e mais em Evolução." action={<Link to="/body" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-ink">Registrar</Link>} /> : (
          <ul className="grid grid-cols-2 gap-x-6 gap-y-3 text-[15px]">{measRows.map((r) => { const d = r.prev != null ? Math.round((r.now - r.prev) * 10) / 10 : null; return <li key={r.l} className="flex items-baseline justify-between border-b border-line pb-2"><span className="text-muted">{r.l}</span><span className="tnum font-semibold">{r.now.toLocaleString("pt-BR")} cm{d != null && d !== 0 && <span className={`ml-1.5 text-xs ${d < 0 ? "text-ok" : "text-warn"}`}>{d > 0 ? "+" : ""}{d.toLocaleString("pt-BR")}</span>}</span></li>; })}</ul>)}
      </Card>

      <Card>
        <SectionTitle action={<Link to="/body" className="text-sm font-medium text-accent">Registrar</Link>}>Peso</SectionTitle>
        <TrendChart data={wpts} unit="kg" decimals={1} domainPadding goal={goalW} height={150} />
      </Card>

      <Card>
        <SectionTitle action={<Link to="/move" className="text-sm font-medium text-accent">Zennvy Move</Link>}>Atividades recentes</SectionTitle>
        {acts.length === 0 ? <EmptyState title="Nenhuma atividade ainda" description="Comece uma corrida ou caminhada." /> : <ul className="divide-y divide-line">{acts.map((a) => (<li key={a.id}><Link to={`/move/activity/${a.id}`} className="flex items-center gap-3 py-3"><IconTile icon={Activity} tone="lime" /><div className="flex-1"><p className="font-semibold">{TYPE_ACT[a.type]}</p><p className="text-xs text-muted">{new Date(a.started_at).toLocaleDateString("pt-BR")} · {formatDuration(a.duration_s)}</p></div><div className="text-right"><p className="tnum text-lg font-bold">{formatKm(Number(a.distance_m))} <span className="text-xs font-medium text-muted">km</span></p>{a.kcal_estimated != null && <p className="text-xs text-muted">~{a.kcal_estimated} kcal</p>}</div></Link></li>))}</ul>}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card><SectionTitle>Calorias · 7 dias</SectionTitle><TrendChart kind="bar" unit="kcal" goal={goals?.kcal} height={150} accent="#dcf04a" data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.kcal }))} /></Card>
        <Card><SectionTitle>Distância (km) · 7 dias</SectionTitle><TrendChart kind="bar" unit="km" decimals={1} height={150} accent="#bfa3fc" data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.km }))} /></Card>
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title="Atalhos">
        <div className="grid grid-cols-3 gap-3 text-center text-[13px] font-medium">
          {([["/diary", "Diário", Utensils], ["/recipes", "Receitas", BookOpen], ["/food", "Alimentos", Grid2x2], ["/ai", "Zennvy AI", Sparkles], ["/water", "Hidratação", Droplet], ["/meds", "Medicamentos", Pill], ["/settings", "Configurações", Cog]] as const).map(([to, l, I]) => (
            <button key={to} onClick={() => { setMenu(false); nav(to); }} className="flex flex-col items-center gap-2 rounded-3xl bg-surface-2 py-4 transition active:scale-95"><IconTile icon={I} tone="lav" />{l}</button>))}
          <button onClick={() => { const n = theme === "light" ? "dark" : "light"; localStorage.setItem("zv.theme", n); document.documentElement.setAttribute("data-theme", n); setMenu(false); }} className="flex flex-col items-center gap-2 rounded-3xl bg-surface-2 py-4 transition active:scale-95"><IconTile icon={theme === "light" ? Moon : Sun} tone="lime" />{theme === "light" ? "Tema escuro" : "Tema claro"}</button>
        </div>
      </Sheet>
      <Sheet open={weightSheet} onClose={() => setWeightSheet(false)} title="Registrar peso">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void saveWeight(); }}>
          <Field label="Peso de hoje (kg)" htmlFor="dw" hint="Atualiza seu progresso e a evolução corporal."><Input id="dw" autoFocus inputMode="decimal" value={wInput} onChange={(e) => setWInput(e.target.value)} placeholder={kg(weight)} /></Field>
          {wErr && <Notice kind="error">{wErr}</Notice>}<Button type="submit" size="lg" className="w-full">Salvar</Button>
        </form>
      </Sheet>
    </div>
  );
}
