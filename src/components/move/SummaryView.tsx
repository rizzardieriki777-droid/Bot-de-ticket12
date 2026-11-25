import { ArrowUpRight } from "lucide-react";
import type { ActivitySummary } from "@/modules/activity/summary";
import { formatDuration, formatKm, formatPace } from "@/modules/activity/geo";
import { Stat } from "@/components/ui/Card";
import { EstimateBadge, Notice } from "@/components/ui/Notice";

/** Distância grande + cartão "Ritmo médio" + faixa Tempo | Calorias | Elevação (layout da referência). */
export function BigMetrics({ distanceM, durationS, avgPace, kcal, elevGain, elevSource }: { distanceM: number; durationS: number; avgPace: number | null; kcal: number | null; elevGain: number | null; elevSource?: string }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div><p className="tnum text-[56px] font-bold leading-none">{formatKm(distanceM)}<span className="ml-1.5 text-[30px] font-semibold">km</span></p><p className="mt-1.5 text-[17px] text-muted">Distância</p></div>
        <div className="min-w-[150px] rounded-[20px] bg-surface-2 p-4"><p className="text-[15px] text-muted">Ritmo médio</p><p className="tnum mt-1 text-[28px] font-bold leading-none text-hotc">{formatPace(avgPace)}<span className="ml-1 text-base font-semibold">min/km</span></p></div>
      </div>
      <div className="mt-6 grid grid-cols-3 divide-x divide-muted/30 text-center">
        <div className="px-1"><p className="tnum text-[28px] font-bold leading-none">{formatDuration(durationS)}</p><p className="mt-1.5 text-[15px] text-muted">Tempo</p></div>
        <div className="px-1"><p className="tnum text-[28px] font-bold leading-none">{kcal != null ? `~${kcal}` : "—"}{kcal != null && <span className="ml-1 text-base font-semibold">kcal</span>}</p><p className="mt-1.5 text-[15px] text-muted">Calorias <EstimateBadge /></p></div>
        <div className="px-1"><p className="tnum text-[28px] font-bold leading-none">{elevGain != null ? Math.round(elevGain) : "—"}{elevGain != null && <span className="ml-1 text-base font-semibold">m</span>}</p><p className="mt-1.5 text-[15px] text-muted">Elevação{elevSource === "dem" ? " (modelo)" : ""}</p></div>
      </div>
    </div>
  );
}

/** Três cards escuros de apoio (Vel. média, Melhor ritmo, Ganho de elev.). */
export function MiniStats({ items }: { items: { icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; label: string; value: string }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {items.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-[20px] bg-surface px-2 py-3.5 text-center shadow-[var(--zv-shadow)]"><Icon className="mx-auto size-7 text-muted" aria-hidden /><p className="mt-2 text-[13px] text-muted">{label}</p><p className="tnum mt-0.5 text-[17px] font-bold">{value}</p></div>
      ))}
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
