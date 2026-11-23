import { estimateCalories, type CalorieResult } from "./calories";
import { computeElevation } from "./elevation";
import { computeSplits } from "./tracker";
import type { ElevationResult, Split, TrackPoint } from "./types";

export interface ActivitySummary {
  distanceM: number;
  durationS: number;
  avgPaceSPerKm: number | null;
  avgSpeedKmh: number | null;
  /** melhor parcial de 1 km completo (s/km) */
  bestPaceSPerKm: number | null;
  elevation: ElevationResult;
  splits: Split[];
  calories: CalorieResult | null;
}

/**
 * Resumo final a partir dos pontos filtrados. Função pura — roda no navegador (tela de resumo)
 * e no servidor (ao salvar), garantindo que o valor persistido seja recalculado, não confiado.
 */
export function summarize(input: {
  points: readonly TrackPoint[];
  type: "run" | "walk";
  durationS: number;
  weightKg: number | null;
  dem?: (number | null)[] | null;
}): ActivitySummary {
  const { points, durationS } = input;
  const distanceM = points[points.length - 1]?.d ?? 0;
  const elevation = computeElevation(points, input.dem ?? null);
  const splits = computeSplits(points);
  const full = splits.filter((s) => !s.partial);
  const avgMps = durationS > 0 ? distanceM / durationS : 0;
  return {
    distanceM,
    durationS,
    avgPaceSPerKm: distanceM >= 20 && avgMps > 0.1 ? 1000 / avgMps : null,
    avgSpeedKmh: distanceM >= 20 ? avgMps * 3.6 : null,
    bestPaceSPerKm: full.length ? Math.min(...full.map((s) => s.paceSPerKm)) : null,
    elevation,
    splits,
    calories: estimateCalories({ type: input.type, weightKg: input.weightKg, distanceM, durationS, elevationGainM: elevation.gainM }),
  };
}

/** Compacta a rota para armazenamento: [lat, lng, alt|null, tempoAtivoMs, precisão]. */
export type StoredPoint = [number, number, number | null, number, number];

export const packRoute = (pts: readonly TrackPoint[]): StoredPoint[] =>
  pts.map((p) => [Math.round(p.lat * 1e6) / 1e6, Math.round(p.lng * 1e6) / 1e6, p.alt != null ? Math.round(p.alt * 10) / 10 : null, Math.round(p.at), Math.round(p.accuracy * 10) / 10]);

/** Reconstrói TrackPoints (com distância acumulada recalculada por haversine) a partir da rota guardada. */
export function unpackRoute(route: StoredPoint[], haversine: (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => number, startMs = 0): TrackPoint[] {
  const out: TrackPoint[] = [];
  let d = 0;
  route.forEach(([lat, lng, alt, at, accuracy], i) => {
    if (i > 0) d += haversine(out[i - 1]!, { lat, lng });
    out.push({ lat, lng, alt, altAccuracy: null, t: startMs + at, at, d, accuracy });
  });
  return out;
}
