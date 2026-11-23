import { ArrowUpRight } from "lucide-react";
import type { ActivitySummary } from "@/modules/activity/summary";
import { formatDuration, formatKm, formatPace } from "@/modules/activity/geo";
import { Stat } from "@/components/ui/Card";
import { EstimateBadge, Notice } from "@/components/ui/Notice";

export function BigMetrics({ distanceM, durationS, avgPace, kcal, elevGain, elevSource }: { distanceM: number; durationS: number; avgPace: number | null; kcal: number | null; elevGain: number | null; elevSource?: string }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3">
      <div className="col-span-2 sm:col-span-3"><Stat big label="Distância" value={formatKm(distanceM)} unit="km" /></div>
      <Stat label="Ritmo médio" value={formatPace(avgPace)} unit="min/km" />
      <Stat label="Tempo" value={formatDuration(durationS)} />
      <Stat label="Calorias" value={kcal != null ? `~${kcal}` : "—"} unit={kcal != null ? "kcal" : undefined} hint={<EstimateBadge />} />
      <Stat label="Elevação" value={elevGain != null ? Math.round(elevGain) : "—"} unit={elevGain != null ? "m" : undefined} hint={elevGain != null ? `ganho acumulado${elevSource === "dem" ? " · modelo digital" : ""}` : "sem dados confiáveis"} />
    </div>
  );
}

export function SplitsTable({ splits }: { splits: ActivitySummary["splits"] }) {
  if (!splits.length) return <p className="text-sm text-muted">Sem parciais (menos de 1 km).</p>;
  const fastest = Math.min(...splits.filter((s) => !s.partial).map((s) => s.paceSPerKm));
  const slowest = Math.max(...splits.map((s) => s.paceSPerKm));
  return (
    <table className="w-full text-sm">
      <thead><tr className="text-left text-[11px] uppercase tracking-wider text-muted"><th className="pb-2">Km</th><th className="pb-2">Ritmo</th><th className="w-1/2 pb-2" /><th className="pb-2 text-right">Elev.</th></tr></thead>
      <tbody className="divide-y divide-line">
        {splits.map((s) => (
          <tr key={s.km}>
            <td className="tnum py-2 font-semibold">{s.partial ? `${formatKm(s.distanceM, 2)}` : s.km}</td>
            <td className="tnum py-2 font-bold">{formatPace(s.paceSPerKm)}{s.paceSPerKm === fastest && !s.partial && <ArrowUpRight className="ml-1 inline size-3.5 text-ok" aria-label="mais rápido" />}</td>
            <td className="py-2"><div className="h-2 rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(8, (1 - (s.paceSPerKm - fastest) / Math.max(1, slowest - fastest + 60)) * 100)}%` }} /></div></td>
            <td className="tnum py-2 text-right text-muted">{s.elevationGainM != null ? `+${Math.round(s.elevationGainM)} m` : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CalorieNote({ summary }: { summary: ActivitySummary }) {
  const c = summary.calories;
  if (!c) return <Notice>Calorias não estimadas: informe seu peso em Evolução corporal.</Notice>;
  return (
    <Notice title="Como estimamos as calorias">
      Equação metabólica do ACSM ({c.model === "acsm_running" ? "corrida" : "caminhada"}) com seu peso, distância, tempo e ganho de elevação: <b>{c.grossKcal} kcal</b> totais, sendo <b>{c.netKcal} kcal</b> acima do repouso. É uma estimativa (erro típico de ±10–20 %), pois GPS não mede gasto energético.
      {c.notes.map((n) => <span key={n} className="mt-1 block">• {n}</span>)}
    </Notice>
  );
}
