import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { TrendChart } from "@/components/charts/TrendChart";
import { RangeTabs, parseRange } from "@/components/RangeTabs";
import { WaterQuickAdd } from "@/components/hydration/WaterQuickAdd";
import { LinkButton } from "@/components/ui/Button";
import { Card, EmptyState, SectionTitle, Stat } from "@/components/ui/Card";
import { EstimateBadge, Notice } from "@/components/ui/Notice";
import { ProgressBar, ProgressRing } from "@/components/ui/Progress";
import { shortDayLabel, todayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { ageFromBirthDate, bmi } from "@/modules/nutrition/energy";
import { currentWeight, getMeasurements, getProfile } from "@/modules/profile/queries";
import { goalsFromProfile } from "@/modules/profile/types";
import { consumedMacros, getDailySeries, getEntriesForDay, getWaterForDay } from "@/modules/stats/queries";
import { formatDuration, formatKm } from "@/modules/activity/geo";

export const metadata: Metadata = { title: "Início" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const profile = (await getProfile(supabase, user!.id))!;
  const today = todayIn(profile.timezone);

  const [measurements, entries, waterMl, series, recentActs] = await Promise.all([
    getMeasurements(supabase, user!.id),
    getEntriesForDay(supabase, user!.id, today),
    getWaterForDay(supabase, user!.id, today),
    getDailySeries(supabase, user!.id, today, range),
    supabase.from("activities").select("id,type,started_at,distance_m,duration_s,kcal_estimated").eq("user_id", user!.id).order("started_at", { ascending: false }).limit(3),
  ]);

  const goals = goalsFromProfile(profile);
  const eaten = consumedMacros(entries);
  const weight = currentWeight(measurements, profile);
  const start = profile.start_weight_kg != null ? Number(profile.start_weight_kg) : null;
  const goalW = profile.goal_weight_kg != null ? Number(profile.goal_weight_kg) : null;
  const age = profile.birth_date ? ageFromBirthDate(profile.birth_date) : null;
  const imc = weight && profile.height_cm ? bmi(weight, Number(profile.height_cm)) : null;
  const weightPoints = [...measurements].filter((m) => m.weight_kg != null).reverse()
    .filter((m) => m.measured_on >= series[0]!.date)
    .map((m) => ({ label: shortDayLabel(m.measured_on), value: Number(m.weight_kg) }));

  let goalPct: number | null = null;
  if (weight != null && start != null && goalW != null && start !== goalW) goalPct = Math.max(0, Math.min(1, (start - weight) / (start - goalW)));
  const label = (d: string) => shortDayLabel(d);
  const acts = (recentActs.data ?? []) as { id: string; type: string; started_at: string; distance_m: number; duration_s: number; kcal_estimated: number | null }[];
  const typeLabel: Record<string, string> = { run: "Corrida", walk: "Caminhada", treadmill: "Esteira" };

  return (
    <div className="space-y-6">
      <header className="zv-rise">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{new Date(`${today}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Olá, {profile.display_name?.split(" ")[0] ?? "atleta"}.</h1>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle>Evolução corporal</SectionTitle>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <Stat label="Peso atual" value={weight != null ? weight.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} unit="kg" big />
            <Stat label="Inicial" value={start != null ? start.toLocaleString("pt-BR") : "—"} unit="kg" />
            <Stat label="Meta" value={goalW != null ? goalW.toLocaleString("pt-BR") : "—"} unit="kg" />
            <Stat label="Variação" value={weight != null && start != null ? `${weight - start > 0 ? "+" : ""}${(weight - start).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : "—"} unit="kg" hint={imc ? `IMC ${imc.toFixed(1)}${age != null ? ` · ${age} anos` : ""}` : undefined} />
          </div>
          {goalPct != null && (
            <div className="mt-5">
              <div className="mb-1.5 flex justify-between text-xs text-muted"><span>Caminho até a meta</span><span className="tnum font-bold text-fg">{Math.round(goalPct * 100)}%</span></div>
              <ProgressBar value={goalPct} max={1} label="Progresso até o peso desejado" />
            </div>
          )}
          <div className="mt-5 flex items-center justify-between">
            <RangeTabs base="/dashboard" current={range} options={[{ days: 7, label: "Semana" }, { days: 30, label: "Mês" }, { days: 90, label: "3 meses" }]} />
            <Link href="/body" className="text-xs font-semibold underline">Registrar pesagem</Link>
          </div>
          <div className="mt-3"><TrendChart data={weightPoints} unit="kg" goal={goalW} decimals={1} domainPadding /></div>
        </Card>

        <Card className="flex flex-col">
          <SectionTitle action={goals ? <EstimateBadge>{goals.source === "estimated" ? "Meta estimada" : goals.source === "professional" ? "Meta profissional" : "Meta manual"}</EstimateBadge> : undefined}>Hoje</SectionTitle>
          <div className="flex items-center gap-5">
            <ProgressRing value={eaten.kcal} max={goals?.kcal ?? 0} size={120} label="Calorias consumidas">
              <div><div className="tnum text-2xl font-black">{Math.round(eaten.kcal)}</div><div className="text-[10px] font-bold uppercase tracking-wider text-muted">{goals ? `de ${goals.kcal} kcal` : "kcal"}</div></div>
            </ProgressRing>
            <div className="flex-1 space-y-3 text-xs">
              {([["Proteínas", eaten.protein, goals?.protein], ["Carboidratos", eaten.carbs, goals?.carbs], ["Gorduras", eaten.fat, goals?.fat]] as const).map(([n, v, g]) => (
                <div key={n}>
                  <div className="mb-1 flex justify-between"><span className="font-semibold">{n}</span><span className="tnum text-muted">{Math.round(v)}{g ? ` / ${g}` : ""} g</span></div>
                  <ProgressBar value={v} max={g ?? 0} label={n} />
                </div>
              ))}
            </div>
          </div>
          {!entries.length && <p className="mt-4 text-xs text-muted">Nenhum alimento registrado hoje.</p>}
          <LinkButton href="/diary" variant="secondary" size="sm" className="mt-auto self-start">Abrir diário</LinkButton>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <SectionTitle>Hidratação</SectionTitle>
          <div className="mb-4 flex items-end justify-between">
            <Stat label="Hoje" value={waterMl.toLocaleString("pt-BR")} unit={`/ ${profile.water_goal_ml.toLocaleString("pt-BR")} ml`} />
            <span className="tnum text-sm font-bold">{Math.round((waterMl / profile.water_goal_ml) * 100)}%</span>
          </div>
          <ProgressBar value={waterMl} max={profile.water_goal_ml} className="mb-4" label="Meta de água" />
          <WaterQuickAdd compact />
        </Card>

        <Card>
          <SectionTitle action={<Link href="/move" className="text-xs font-semibold underline">Zennvy Move</Link>}>Atividades recentes</SectionTitle>
          {acts.length === 0 ? (
            <EmptyState title="Nenhuma atividade ainda" description="Inicie uma corrida, caminhada ou registre a esteira." action={<LinkButton href="/move" size="sm">Começar</LinkButton>} />
          ) : (
            <ul className="divide-y divide-line">
              {acts.map((a) => (
                <li key={a.id}>
                  <Link href={`/move/${a.id}`} className="flex items-center justify-between py-3">
                    <div><p className="font-semibold">{typeLabel[a.type] ?? a.type}</p><p className="text-xs text-muted">{new Date(a.started_at).toLocaleDateString("pt-BR")} · {formatDuration(a.duration_s)}</p></div>
                    <div className="text-right"><p className="tnum text-lg font-black">{formatKm(Number(a.distance_m))} <span className="text-xs font-semibold text-muted">km</span></p>{a.kcal_estimated != null && <p className="text-xs text-muted">~{a.kcal_estimated} kcal</p>}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <SectionTitle>Calorias registradas por dia</SectionTitle>
          <TrendChart kind="bar" unit="kcal" goal={goals?.kcal} data={series.map((s) => ({ label: label(s.date), value: s.kcal != null ? Math.round(s.kcal) : null }))} />
        </Card>
        <Card>
          <SectionTitle>Distância percorrida (km)</SectionTitle>
          <TrendChart kind="bar" unit="km" decimals={1} data={series.map((s) => ({ label: label(s.date), value: s.distanceKm != null ? Math.round(s.distanceKm * 100) / 100 : null }))} />
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4 bg-ink text-white">
        <div className="flex items-center gap-4">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand text-ink"><Sparkles className="size-6" aria-hidden /></span>
          <div><p className="text-lg font-black">Converse com a Zennvy AI</p><p className="text-sm text-white/70">Analise rótulos, refeições e sua evolução com o contexto que você autorizar.</p></div>
        </div>
        <LinkButton href="/ai">Abrir</LinkButton>
      </Card>
      {!goals && <Notice kind="info">Defina metas nutricionais em Configurações para ver o progresso diário.</Notice>}
    </div>
  );
}
