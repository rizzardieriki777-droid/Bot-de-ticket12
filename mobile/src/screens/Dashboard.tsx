import { useLiveQuery } from "dexie-react-hooks";
import { Activity, Droplets, Flame, Sparkles, Utensils } from "lucide-react";
import { Link } from "react-router-dom";
import { TrendChart } from "@/components/charts/TrendChart";
import { Card, EmptyState, SectionTitle } from "@/components/ui/Card";
import { CountUp } from "@/components/ui/CountUp";
import { EstimateBadge } from "@/components/ui/Notice";
import { ProgressBar, ProgressRing } from "@/components/ui/Progress";
import { addDays, dateRange, shortDayLabel } from "@/lib/dates";
import { formatDuration, formatKm } from "@/modules/activity/geo";
import { ageFromBirthDate, bmi } from "@/modules/nutrition/energy";
import { db, localDate, TYPE_ACT } from "../db";
import { consumed } from "../lib/data";
import { useEntries, useProfile, useWaterTotal } from "../lib/hooks";
import { WaterQuick } from "../components/WaterQuick";
import { AccentIcon, Hero, WaterGlass } from "../ui";

const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };

export function Dashboard() {
  const profile = useProfile();
  const today = localDate();
  const entries = useEntries(today) ?? [];
  const water = useWaterTotal(today) ?? 0;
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
  if (!profile) return null;

  const eaten = consumed(entries); const goals = profile.goals;
  const withW = measures.filter((m) => m.weightKg != null);
  const weight = withW.at(-1)?.weightKg ?? profile.startWeightKg;
  const start = profile.startWeightKg, goalW = profile.goalWeightKg;
  const pct = goalW != null && start !== goalW ? Math.max(0, Math.min(1, (start - weight) / (start - goalW))) : null;
  const imc = bmi(weight, profile.heightCm); const age = ageFromBirthDate(profile.birthDate);
  const wpts = withW.filter((m) => m.date >= addDays(today, -89)).map((m) => ({ label: shortDayLabel(m.date), value: m.weightKg }));
  const left = goals ? Math.round(goals.kcal - eaten.kcal) : null;
  // sequência real: dias consecutivos (até hoje) com algum registro de alimento
  const streak = (() => { let n = 0; for (let i = 0; i < 30; i++) { const d = addDays(today, -i); if (series.find((s) => s.d === d)?.kcal != null || (i === 0 && entries.length)) n++; else if (i === 0) continue; else break; } return n; })();

  return (
    <div className="zv-stagger space-y-4">
      <header className="flex items-end justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" })}</p><h1 className="mt-1 text-[2rem] font-black leading-none tracking-tight">{greeting()},<br /><span className="bg-brand bg-clip-text text-transparent" style={{ backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent" }}>{profile.name.split(" ")[0]}</span></h1></div>
        {streak > 0 && <div className="zv-pop flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-black"><Flame className="size-4 text-food" aria-hidden />{streak} {streak === 1 ? "dia" : "dias"}</div>}
      </header>

      <Hero>
        <div className="mb-3 flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">Hoje</span>{goals && <EstimateBadge>{goals.source === "estimated" ? "Meta estimada" : goals.source === "professional" ? "Meta profissional" : "Meta manual"}</EstimateBadge>}</div>
        <div className="flex items-center gap-5">
          <ProgressRing value={eaten.kcal} max={goals?.kcal ?? 0} size={132} stroke={12} label="Calorias" accent={["#38bdf8", "#e879f9"]}>
            <div><div className="tnum text-3xl font-black text-white"><CountUp value={Math.round(eaten.kcal)} /></div><div className="text-[10px] font-bold uppercase tracking-wider text-white/70">{goals ? `de ${goals.kcal} kcal` : "kcal"}</div></div>
          </ProgressRing>
          <div className="flex-1 space-y-3 text-xs">
            {([["Proteínas", eaten.protein, goals?.protein, "var(--c-ai)"], ["Carboidratos", eaten.carbs, goals?.carbs, "var(--c-water)"], ["Gorduras", eaten.fat, goals?.fat, "var(--c-food)"]] as const).map(([n, v, g, c]) => (
              <div key={n}><div className="mb-1 flex justify-between text-white"><b>{n}</b><span className="tnum text-white/70">{Math.round(v)}{g ? ` / ${g}` : ""} g</span></div><ProgressBar value={v} max={g ?? 0} label={n} accent={c} className="bg-white/15" /></div>
            ))}
          </div>
        </div>
        <p className="mt-4 text-sm text-white/80">{left == null ? "Defina metas em Configurações." : left >= 0 ? <>Restam <b className="tnum text-white">{left}</b> kcal para a meta de hoje.</> : <><b className="tnum text-white">{-left}</b> kcal acima da meta.</>}</p>
      </Hero>

      <nav aria-label="Ações rápidas" className="grid grid-cols-4 gap-2.5">
        {([["/move/run", "Correr", Activity, "var(--c-move)"], ["/diary/add", "Refeição", Utensils, "var(--c-food)"], ["/water", "Água", Droplets, "var(--c-water)"], ["/ai", "IA", Sparkles, "var(--c-ai)"]] as const).map(([to, l, I, c]) => (
          <Link key={to} to={to} className="card-lift flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface py-3.5 text-xs font-bold"><AccentIcon icon={I} color={c} size={44} />{l}</Link>
        ))}
      </nav>

      <Card>
        <SectionTitle>Evolução corporal</SectionTitle>
        <div className="grid grid-cols-2 items-end gap-5">
          <div><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Peso atual</p><p className="tnum mt-1 text-5xl font-black leading-none"><CountUp value={weight} decimals={1} /><span className="ml-1 text-lg font-semibold text-muted">kg</span></p></div>
          <dl className="space-y-1.5 text-sm">{([["Início", `${start.toLocaleString("pt-BR")} kg`], ["Meta", goalW != null ? `${goalW.toLocaleString("pt-BR")} kg` : "—"], ["Variação", `${weight - start > 0 ? "+" : ""}${(weight - start).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`]] as const).map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-2 border-b border-line pb-1"><dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{k}</dt><dd className="tnum font-black">{v}</dd></div>)}</dl>
        </div>
        <p className="mt-2 text-xs text-muted">{imc ? `IMC ${imc.toFixed(1)}` : ""}{age != null ? ` · ${age} anos` : ""}</p>
        {pct != null && <div className="mt-3"><div className="mb-1.5 flex justify-between text-xs text-muted"><span>Caminho até a meta</span><b className="tnum text-fg">{Math.round(pct * 100)}%</b></div><ProgressBar value={pct} max={1} label="Progresso até a meta" /></div>}
        <div className="mt-4"><TrendChart data={wpts} unit="kg" decimals={1} domainPadding goal={goalW} height={150} accent="var(--c-body)" /></div>
        <Link to="/body" className="mt-2 inline-block text-xs font-bold text-accent underline">Registrar pesagem</Link>
      </Card>

      <Card>
        <SectionTitle>Hidratação</SectionTitle>
        <div className="flex items-center gap-5"><WaterGlass pct={profile.waterGoalMl ? water / profile.waterGoalMl : 0} height={150} />
          <div className="flex-1 space-y-3"><div><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Hoje</p><p className="tnum text-3xl font-black"><CountUp value={water} /><span className="ml-1 text-sm font-semibold text-muted">/ {profile.waterGoalMl.toLocaleString("pt-BR")} ml</span></p></div><WaterQuick compact /></div></div>
      </Card>

      <Card>
        <SectionTitle action={<Link to="/move" className="text-xs font-bold text-accent underline">Zennvy Move</Link>}>Atividades recentes</SectionTitle>
        {acts.length === 0 ? <EmptyState title="Nenhuma atividade ainda" description="Comece uma corrida ou caminhada." /> : <ul className="divide-y divide-line">{acts.map((a) => (<li key={a.id}><Link to={`/move/activity/${a.id}`} className="flex items-center gap-3 py-3"><AccentIcon icon={Activity} color="var(--c-move)" /><div className="flex-1"><p className="font-semibold">{TYPE_ACT[a.type]}</p><p className="text-xs text-muted">{new Date(a.started_at).toLocaleDateString("pt-BR")} · {formatDuration(a.duration_s)}</p></div><div className="text-right"><p className="tnum text-lg font-black">{formatKm(Number(a.distance_m))} <span className="text-xs text-muted">km</span></p>{a.kcal_estimated != null && <p className="text-xs text-muted">~{a.kcal_estimated} kcal</p>}</div></Link></li>))}</ul>}
      </Card>

      <div className="grid gap-4"><Card><SectionTitle>Calorias registradas · 7 dias</SectionTitle><TrendChart kind="bar" unit="kcal" goal={goals?.kcal} height={150} accent="var(--c-food)" data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.kcal }))} /></Card>
        <Card><SectionTitle>Distância (km) · 7 dias</SectionTitle><TrendChart kind="bar" unit="km" decimals={1} height={150} accent="var(--c-move)" data={series.map((s) => ({ label: shortDayLabel(s.d), value: s.km }))} /></Card></div>
    </div>
  );
}
