import type { Metadata } from "next";
import { Footprints, Gauge, PersonStanding } from "lucide-react";
import Link from "next/link";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { getUserContext } from "@/lib/context";
import { addDays } from "@/lib/dates";
import { formatDuration, formatKm, formatPace } from "@/modules/activity/geo";
import { getRecentActivities, getRecords, TYPE_LABEL } from "@/modules/activity/queries";

export const metadata: Metadata = { title: "Zennvy Move" };

const MODES = [
  { href: "/move/run", label: "Corrida", desc: "GPS, ritmo, parciais e elevação em tempo real.", icon: PersonStanding },
  { href: "/move/walk", label: "Caminhada", desc: "Acompanhe distância, passo e subidas.", icon: Footprints },
  { href: "/move/treadmill", label: "Esteira", desc: "Sem GPS: informe distância, tempo e inclinação.", icon: Gauge },
];

export default async function MovePage() {
  const { supabase, user, today } = await getUserContext();
  const [acts, rr, rw] = await Promise.all([getRecentActivities(supabase, user.id), getRecords(supabase, user.id, "run"), getRecords(supabase, user.id, "walk")]);
  const weekStart = addDays(today, -6);
  const week = acts.filter((a) => a.started_at.slice(0, 10) >= weekStart);
  const weekKm = week.reduce((s, a) => s + Number(a.distance_m), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Zennvy Move" subtitle="Escolha a modalidade para começar." />
      <div className="grid gap-3 md:grid-cols-3">
        {MODES.map(({ href, label, desc, icon: Icon }) => (
          <Link key={href} href={href} className="group rounded-card border border-line bg-surface p-6 transition hover:border-brand">
            <span className="grid size-12 place-items-center rounded-2xl bg-brand text-ink"><Icon className="size-6" aria-hidden /></span>
            <h2 className="mt-5 text-2xl font-black">{label}</h2><p className="mt-1 text-sm text-muted">{desc}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <SectionTitle>Últimos 7 dias</SectionTitle>
          <p className="tnum text-4xl font-black">{formatKm(weekKm)}<span className="ml-1 text-lg text-muted">km</span></p>
          <p className="mt-1 text-sm text-muted">{week.length} atividade{week.length === 1 ? "" : "s"}</p>
        </Card>
        <Card className="lg:col-span-2">
          <SectionTitle>Recordes pessoais</SectionTitle>
          {rr.longestM == null && rw.longestM == null ? <p className="text-sm text-muted">Seus recordes aparecem após a primeira atividade salva.</p> : (
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              {([["Maior corrida", rr.longestM != null ? `${formatKm(rr.longestM)} km` : "—"], ["Melhor ritmo médio (corrida ≥ 1 km)", rr.bestAvgPace != null ? `${formatPace(rr.bestAvgPace)} /km` : "—"], ["Melhor km (corrida)", rr.bestKmPace != null ? `${formatPace(rr.bestKmPace)} /km` : "—"], ["Maior caminhada", rw.longestM != null ? `${formatKm(rw.longestM)} km` : "—"]] as const).map(([k, v]) => (<div key={k}><dt className="text-[11px] font-bold uppercase leading-tight tracking-wider text-muted">{k}</dt><dd className="tnum mt-1 text-xl font-black">{v}</dd></div>))}
            </dl>
          )}
        </Card>
      </div>
      <Card>
        <SectionTitle>Histórico</SectionTitle>
        {acts.length === 0 ? <EmptyState title="Nenhuma atividade salva" description="Suas atividades aparecem aqui depois de finalizadas e confirmadas." /> : (
          <ul className="divide-y divide-line">
            {acts.map((a) => (
              <li key={a.id}><Link href={`/move/${a.id}`} className="flex items-center justify-between gap-4 py-3">
                <div><p className="font-semibold">{TYPE_LABEL[a.type]}</p><p className="text-xs text-muted">{new Date(a.started_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {formatDuration(a.duration_s)}{a.source === "manual" ? " · manual" : ""}</p></div>
                <div className="text-right"><p className="tnum text-lg font-black">{formatKm(Number(a.distance_m))} <span className="text-xs font-semibold text-muted">km</span></p><p className="tnum text-xs text-muted">{formatPace(a.avg_pace_s_per_km != null ? Number(a.avg_pace_s_per_km) : null)} /km{a.kcal_estimated != null ? ` · ~${a.kcal_estimated} kcal` : ""}</p></div>
              </Link></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
