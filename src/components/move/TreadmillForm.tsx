"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { saveTreadmillActivity, type ActivityState } from "@/modules/activity/actions";
import { estimateCalories, treadmillStats } from "@/modules/activity/calories";
import { formatPace } from "@/modules/activity/geo";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { EstimateBadge, Notice } from "@/components/ui/Notice";

export function TreadmillForm({ today, weightKg }: { today: string; weightKg: number | null }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ActivityState, FormData>(saveTreadmillActivity, {});
  const [v, setV] = useState({ dist: "", min: "", speed: "", incline: "" });
  useEffect(() => { if (state.id) router.push(`/move/${state.id}`); }, [state.id, router]);

  const n = (s: string) => { const x = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(x) ? x : null; };
  const min = n(v.min);
  const dist = n(v.dist) ?? (n(v.speed) && min ? (n(v.speed)! * min) / 60 : null);
  const st = dist && min ? treadmillStats(dist, min) : null;
  const cal = st && min ? estimateCalories({ type: "treadmill", weightKg, distanceM: dist! * 1000, durationS: min * 60, inclinePct: n(v.incline) ?? 0 }) : null;
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data" htmlFor="date"><Input id="date" name="date" type="date" defaultValue={today} max={today} required /></Field>
        <Field label="Hora" htmlFor="time"><Input id="time" name="time" type="time" defaultValue="07:00" /></Field>
        <Field label="Duração (min)" htmlFor="duration_min"><Input id="duration_min" name="duration_min" inputMode="decimal" required value={v.min} onChange={set("min")} /></Field>
        <Field label="Distância (km)" htmlFor="distance_km" hint="Ou informe a velocidade média."><Input id="distance_km" name="distance_km" inputMode="decimal" value={v.dist} onChange={set("dist")} /></Field>
        <Field label="Velocidade média (km/h)" htmlFor="speed_kmh"><Input id="speed_kmh" name="speed_kmh" inputMode="decimal" value={v.speed} onChange={set("speed")} /></Field>
        <Field label="Inclinação (%)" htmlFor="incline_pct"><Input id="incline_pct" name="incline_pct" inputMode="decimal" value={v.incline} onChange={set("incline")} /></Field>
        <Field label="Freq. cardíaca média (bpm)" htmlFor="avg_hr" hint="Opcional."><Input id="avg_hr" name="avg_hr" inputMode="numeric" /></Field>
      </div>
      {st && (
        <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface-2 p-4 text-center">
          <div><p className="text-[11px] font-bold uppercase tracking-wider text-muted">Ritmo médio</p><p className="tnum text-xl font-black">{formatPace(st.paceSPerKm)}</p></div>
          <div><p className="text-[11px] font-bold uppercase tracking-wider text-muted">Velocidade</p><p className="tnum text-xl font-black">{st.avgSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km/h</p></div>
          <div><p className="text-[11px] font-bold uppercase tracking-wider text-muted">Calorias</p><p className="tnum text-xl font-black">{cal ? `~${cal.grossKcal}` : "—"}</p><EstimateBadge /></div>
        </div>
      )}
      {!weightKg && <Notice>Registre seu peso em Evolução corporal para estimar calorias.</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Salvando…" : "Salvar atividade"}</Button>
      <p className="text-xs text-muted">A esteira não usa GPS. Os dados são os exibidos pelo equipamento; futuramente poderão vir de relógios e outros dispositivos.</p>
    </form>
  );
}
