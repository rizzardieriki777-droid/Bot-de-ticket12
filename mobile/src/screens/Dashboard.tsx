import { useLiveQuery } from "dexie-react-hooks";
import { Activity, Droplets, Sparkles, Utensils } from "lucide-react";
import { Link } from "react-router-dom";
import { TrendChart } from "@/components/charts/TrendChart";
import { LinkButton } from "@/components/ui/Button";
import { Card, EmptyState, SectionTitle, Stat } from "@/components/ui/Card";
import { EstimateBadge } from "@/components/ui/Notice";
import { ProgressBar, ProgressRing } from "@/components/ui/Progress";
import { addDays, dateRange, shortDayLabel } from "@/lib/dates";
import { formatDuration, formatKm } from "@/modules/activity/geo";
import { ageFromBirthDate, bmi } from "@/modules/nutrition/energy";
import { db, localDate, TYPE_ACT } from "../db";
import { consumed } from "../lib/data";
import { useEntries, useProfile, useWaterTotal } from "../lib/hooks";
import { WaterQuick } from "../components/WaterQuick";

export function Dashboard() {
  const profile = useProfile();
  const today = localDate();
  const entries = useEntries(today) ?? [];
  const water = useWaterTotal(today) ?? 0;
  const measures = useLiveQuery(() => db.measurements.orderBy("date").toArray(), []) ?? [];
  const acts = useLiveQuery(() => db.activities.orderBy("startedAt").reverse().limit(3).toArray(), []) ?? [];
  const range = 7;
  const series = useLiveQuery(async () => {
    const days = dateRange(today, range); const start = days[0]!;
    const [es, as] = await Promise.all([db.entries.where("date").aboveOrEqual(start).toArray(), db.activities.where("startedAt").aboveOrEqual(start).toArray()]);
    return days.map((d) => {
      const e = es.filter((x) => x.date === d && x.status === "consumed"); const a = as.filter((x) => x.started_at.slice(0, 10) === d);
      return { d, kcal: e.length ? Math.round(e.reduce((s, x) => s + x.kcal, 0)) : null, km: a.length ? Math.round(a.reduce((s, x) => s + Number(x.distance_m), 0) / 10) / 100 : null };
    });
  }, [today]) ?? [];
  if (!profile) return null;

  const eaten = consumed(entries); const goals = profile.goals;
  const withW = measures.filter((m) => m.weightKg != null);
  const weight = withW.at(-1)?.weightKg ?? profile.startWeightKg;
  const start = profile.startWeightKg, goalW = profile.goalWeightKg;
  const pct = goalW != null && start !== goalW ? Math.max(0, Math.min(1, (start - weight) / (start - goalW))) : null;
  const imc = bmi(weight, profile.heightCm); const age = ageFromBirthDate(profile.birthDate);
  const wpts = withW.filter((m) => m.date >= addDays(today, -89)).map((m) => ({ label: shortDayLabel(m.date), value: m.weightKg }));

  return (
    <div className="space-y-4">
      <header><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p><h1 className="mt-1 text-3xl font-black">Olá, {profile.name.split(" ")[0]}.</h1></header>
      <nav aria-label="Ações rápidas" className="grid grid-cols-4 gap-2">
        {([["/move/run", "Correr", Activity], ["/diary/add", "Refeição", Utensils], ["/water", "Água", Droplets], ["/ai", "IA", Sparkles]] as const).map(([to, l, I]) => (
          <Link key={to} to={to} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface py-3.5 text-xs font-bold active:scale-95 transition"><span className="grid size-10 place-items-center rounded-full bg-brand text-ink"><I className="size-5" aria-hidden /></span>{l}</Link>
        ))}
      </nav>
      <Card>
        <SectionTitle action={goals ? <EstimateBadge>{goals.source === "estimated" ? "Meta estimada" : goals.source === "professional" ? "Meta profissional" : "Meta manual"}</EstimateBadge> : undefined}>Hoje</SectionTitle>
        <div className="flex items-center gap-5">
          <ProgressRing value={eaten.kcal} max={goals?.kcal ?? 0} size={116} label="Calorias"><div><div className="tnum text-2xl font-black">{Math.round(eaten.kcal)}</div><div className="text-[10px] font-bold uppercase tracking-wider text-muted">{goals ? `de ${goals.kcal}` : "kcal"}</div></div></ProgressRing>
          <div className="flex-1 space-y-2.5 text-xs">{([["Proteínas", eaten.protein, goals?.protein], ["Carboidratos", eaten.carbs, goals?.carbs], ["Gorduras", eaten.fat, goals?.fat]] as const).map(([n, v, g]) => (<div key={n}><div className="mb-1 flex justify-between"><b>{n}</b><span className="tnum text-muted">{Math.round(v)}{g ? ` / ${g}` : ""} g</span></div><ProgressBar value={v} max={g ?? 0} label={n} /></div>))}</div>
        </div>
        <LinkButton href="/diary" variant="secondary" size="sm" className="mt-4">Abrir diário</LinkButton>
      </Card>
      <Card>
        <SectionTitle>Evolução corporal</SectionTitle>
        <div className="grid grid-cols-2 gap-5"><Stat big label="Peso atual" value={weight.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} unit="kg" /><dl className="space-y-2 text-sm">{([["Início", `${start.toLocaleString("pt-BR")} kg`], ["Meta", goalW != null ? `${goalW.toLocaleString("pt-BR")} kg` : "—"], ["Variação", `${weight - start > 0 ? "+" : ""}${(weight - start).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`]] as const).map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-2 border-b border-line pb-1.5"><dt className="text-[11px] font-bold uppercase tracking-wider text-muted">{k}</dt><dd className="tnum font-black">{v}</dd></div>)}</dl></div>
        <p className="mt-2 text-xs text-muted">{imc ? `IMC ${imc.toFixed(1)}` : ""}{age != null ? ` · ${age} anos` : ""}</p>
        {pct != null && <div className="mt-3"><div className="mb-1 flex justify-between text-xs text-muted"><span>Caminho até a meta</span><b className="tnum text-fg">{Math.round(pct * 100)}%</b></div><ProgressBar value={pct} max={1} label="Progresso até a meta" /></div>}
        <div className="mt-4"><TrendChart data={wpts} unit="kg" decimals={1} domainPadding goal={goalW} height={150} /></div>
        <Link to="/body" className="mt-2 inline-block text-xs font-semibold underline">Registrar pesagem</Link>
      </Card>
      <Card><SectionTitle>Hidratação</SectionTitle><div className="mb-3 flex items-end justify-between"><Stat label="Hoje" value={water.toLocaleString("pt-BR")} unit={`/ ${profile.waterGoalMl.toLocaleString("pt-BR")} ml`} /><b className="tnum">{Math.round((water / profile.waterGoalMl) * 100)}%</b></div><ProgressBar value={water} max={profile.waterGoalMl} className="mb-3" label="Meta de água" /><WaterQuick compact /></Card>
      <Card><SectionTitle action={<Link to="/move" className="text-xs font-semibold underline">Zennvy Move</Link>}>Atividades recentes</SectionTitle>
        {acts.length === 0 ? <EmptyState title="Nenhuma atividade ainda" action={<LinkButton href="/move" size="sm">Começar</LinkButton>} /> : <ul className="divide-y divide-line">{acts.map((a) => (<li key={a.id}><Link to={`/move/activity/${a.id}`} className="flex items-center justify-between py-3"><div><p className="font-semibold">{TYPE_ACT[a.type]}</p><p className="text-xs text-muted">{new Date(a.started_at).toLocaleDateString("pt-BR")} · {formatDuration(a.duration_s)}</p></div><div className="text-right"><p className="tnum text-lg font-black">{formatKm(Number(a.distance_m))} <span className="text-xs text-muted">km</span></p>{a.kcal_estimated != null && <p className="text-xs text-muted">~{a.kcal_estimated} kcal</p>}</div></Link></li>))}</ul>}
      </Card>
      <Card><SectionTitle>Calorias registradas (7 dias)</SectionTitle><TrendChart kind="bar" unit="kcal" goal={goals?.kcal} height={150} data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.kcal }))} /></Card>
      <Card><SectionTitle>Distância (km, 7 dias)</SectionTitle><TrendChart kind="bar" unit="km" decimals={1} height={150} data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.km }))} /></Card>
      <Card className="flex items-center justify-between gap-4 bg-ink text-white"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-brand text-ink"><Sparkles className="size-5" aria-hidden /></span><div><p className="font-black">Zennvy AI</p><p className="text-xs text-white/70">Rótulos, refeições e evolução.</p></div></div><LinkButton href="/ai" size="sm">Abrir</LinkButton></Card>
    </div>
  );
}
