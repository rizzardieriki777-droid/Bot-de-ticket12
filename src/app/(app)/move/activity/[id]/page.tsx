import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RouteMap } from "@/components/move/DynamicMap";
import { DeleteActivity } from "@/components/move/DeleteActivity";
import { BigMetrics, SplitsTable } from "@/components/move/SummaryView";
import { Card, SectionTitle, Stat } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { getUserContext } from "@/lib/context";
import { heartRateCalories } from "@/modules/activity/calories";
import { formatPace } from "@/modules/activity/geo";
import { getActivity, TYPE_LABEL } from "@/modules/activity/queries";
import { ageFromBirthDate } from "@/modules/nutrition/energy";

export const metadata: Metadata = { title: "Atividade" };

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getUserContext();
  const a = await getActivity(supabase, id);
  if (!a) notFound();
  const route = (a.route ?? []).map(([lat, lng]) => ({ lat, lng }));
  const hr = a.avg_heart_rate ? heartRateCalories({ avgHeartRate: a.avg_heart_rate, ageYears: profile.birth_date ? ageFromBirthDate(profile.birth_date) : null, sex: profile.sex, weightKg: a.weight_kg_used != null ? Number(a.weight_kg_used) : null, durationS: a.duration_s }) : null;
  const q = a.gps_quality;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/move" className="text-sm text-muted underline">← Zennvy Move</Link>
      <header><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{TYPE_LABEL[a.type]}</p><h1 className="text-2xl font-black">{new Date(a.started_at).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" })}</h1></header>
      <Card>
        <BigMetrics distanceM={Number(a.distance_m)} durationS={a.duration_s} avgPace={a.avg_pace_s_per_km != null ? Number(a.avg_pace_s_per_km) : null} kcal={a.kcal_estimated} elevGain={a.elevation_gain_m != null ? Number(a.elevation_gain_m) : null} elevSource={a.elevation_source ?? undefined} />
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
          {a.type !== "treadmill" && <Stat label="Melhor ritmo (km)" value={formatPace(a.best_pace_s_per_km != null ? Number(a.best_pace_s_per_km) : null)} unit="min/km" />}
          <Stat label="Velocidade média" value={a.avg_speed_kmh != null ? Number(a.avg_speed_kmh).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} unit="km/h" />
          {a.type === "treadmill" && <Stat label="Inclinação" value={a.incline_pct ?? 0} unit="%" />}
          {a.avg_heart_rate && <Stat label="FC média" value={a.avg_heart_rate} unit="bpm" />}
          {a.min_alt_m != null && <Stat label="Altitude mín./máx." value={`${Math.round(Number(a.min_alt_m))}–${Math.round(Number(a.max_alt_m))}`} unit="m" />}
          {a.elevation_loss_m != null && <Stat label="Perda de elevação" value={Math.round(Number(a.elevation_loss_m))} unit="m" />}
        </div>
      </Card>
      {route.length > 1 && <RouteMap points={route} height={320} showStartEnd />}
      {a.splits && a.splits.length > 0 && <Card><SectionTitle>Parciais por quilômetro</SectionTitle><SplitsTable splits={a.splits} /></Card>}
      <Notice title="Sobre os números">
        {a.kcal_estimated != null ? <>Calorias: <b>estimativa</b> pela equação do ACSM com o peso de {a.weight_kg_used ? `${Number(a.weight_kg_used).toLocaleString("pt-BR")} kg` : "—"} na data do registro (erro típico de ±10–20 %).{hr != null && <> Pela frequência cardíaca (Keytel et al.) seria ≈ <b>{hr} kcal</b>.</>}</> : "Calorias não estimadas (peso não disponível)."}
        {a.elevation_source === "dem" && " Elevação obtida de modelo digital de terreno (~90 m de resolução), pois a altitude do GPS não estava disponível ou confiável."}
        {a.elevation_source === "gps" && " Elevação calculada com altitude do GPS suavizada; oscilações menores que 3 m são ignoradas."}
        {q && typeof q.low_accuracy === "number" && q.low_accuracy > 0 && ` Leituras descartadas por baixa precisão: ${q.low_accuracy}.`}
      </Notice>
      <DeleteActivity id={a.id} />
    </div>
  );
}
