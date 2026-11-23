import { db } from "../db";
import { haversine } from "@/modules/activity/geo";
import { packRoute, unpackRoute, summarize, type ActivitySummary } from "@/modules/activity/summary";
import type { TrackPoint } from "@/modules/activity/types";

/** Salva corrida/caminhada localmente. A rota é reempacotada e os totais vêm de `summarize` (função pura testada). */
export async function saveGpsActivity(i: { type: "run" | "walk"; startedAtMs: number; summary: ActivitySummary; points: readonly TrackPoint[]; weightKg: number | null; quality: Record<string, number> }): Promise<{ id?: number; error?: string }> {
  const s = i.summary;
  if (s.distanceM < 50) return { error: "Distância muito curta para salvar (mín. 50 m)." };
  if (s.distanceM / s.durationS > 12.5) return { error: "Velocidade média implausível para corrida/caminhada." };
  // recalcula a partir da rota empacotada (mesmo caminho do servidor): evita divergência entre tela e dado salvo
  const route = packRoute(i.points);
  const pts = unpackRoute(route, haversine, i.startedAtMs);
  const r = summarize({ points: pts, type: i.type, durationS: s.durationS, weightKg: i.weightKg, dem: s.elevation.source === "dem" ? s.elevation.smoothed : null });
  const id = await db.activities.add({
    type: i.type, started_at: new Date(i.startedAtMs).toISOString(), duration_s: s.durationS, distance_m: Math.round(r.distanceM * 10) / 10,
    avg_pace_s_per_km: r.avgPaceSPerKm != null ? Math.round(r.avgPaceSPerKm * 10) / 10 : null, best_pace_s_per_km: r.bestPaceSPerKm != null ? Math.round(r.bestPaceSPerKm * 10) / 10 : null,
    avg_speed_kmh: r.avgSpeedKmh != null ? Math.round(r.avgSpeedKmh * 100) / 100 : null, kcal_estimated: r.calories?.grossKcal ?? null, calorie_model: r.calories?.model ?? null, weight_kg_used: i.weightKg,
    elevation_gain_m: r.elevation.gainM, elevation_loss_m: r.elevation.lossM, min_alt_m: r.elevation.minAltM != null ? Math.round(r.elevation.minAltM * 10) / 10 : null, max_alt_m: r.elevation.maxAltM != null ? Math.round(r.elevation.maxAltM * 10) / 10 : null,
    elevation_source: r.elevation.source, incline_pct: null, avg_heart_rate: null, splits: r.splits, route, gps_quality: i.quality, source: "native",
  });
  return { id };
}
