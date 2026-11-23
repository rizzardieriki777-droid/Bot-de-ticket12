import type { Measurement, MeasureKey } from "./types";

export type MetricKey = "weight_kg" | MeasureKey;

export interface MetricDelta { key: MetricKey; first: number | null; latest: number | null; delta: number | null; firstOn: string | null; latestOn: string | null }

const val = (m: Measurement, k: MetricKey): number | null => (m[k] == null ? null : Number(m[k]));

/** Compara o primeiro e o mais recente valor registrados de cada métrica (medições vêm em ordem decrescente de data). */
export function compareSinceStart(measurements: Measurement[], keys: MetricKey[]): MetricDelta[] {
  return keys.map((key) => {
    const withVal = measurements.filter((m) => val(m, key) != null);
    const latestM = withVal[0];
    const firstM = withVal[withVal.length - 1];
    const latest = latestM ? val(latestM, key) : null;
    const first = firstM ? val(firstM, key) : null;
    return { key, first, latest, delta: first != null && latest != null && withVal.length > 1 ? Math.round((latest - first) * 10) / 10 : null, firstOn: firstM?.measured_on ?? null, latestOn: latestM?.measured_on ?? null };
  });
}

/** Compara o valor mais recente com o último registrado em ou antes de `daysAgo` dias atrás. */
export function compareWithPast(measurements: Measurement[], key: MetricKey, todayIso: string, daysAgo: number): { past: number | null; latest: number | null; delta: number | null; pastOn: string | null } {
  const cutoff = new Date(`${todayIso}T12:00:00Z`); cutoff.setUTCDate(cutoff.getUTCDate() - daysAgo);
  const cutIso = cutoff.toISOString().slice(0, 10);
  const withVal = measurements.filter((m) => val(m, key) != null);
  const latestM = withVal[0];
  const pastM = withVal.find((m) => m.measured_on <= cutIso && m !== latestM);
  const latest = latestM ? val(latestM, key) : null;
  const past = pastM ? val(pastM, key) : null;
  return { past, latest, delta: past != null && latest != null ? Math.round((latest - past) * 10) / 10 : null, pastOn: pastM?.measured_on ?? null };
}
