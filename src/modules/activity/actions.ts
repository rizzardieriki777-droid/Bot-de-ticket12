"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { optNum, reqNum } from "@/lib/form";
import { ageFromBirthDate } from "@/modules/nutrition/energy";
import { currentWeight, getMeasurements, getProfile } from "@/modules/profile/queries";
import { estimateCalories, heartRateCalories, treadmillStats } from "./calories";
import { fetchDemElevations } from "./dem";
import { haversine } from "./geo";
import { packRoute, summarize, unpackRoute, type StoredPoint } from "./summary";
import { computeElevation } from "./elevation";

export interface ActivityState { ok?: boolean; error?: string; id?: string }

const MAX_POINTS = 40_000;
const routeSchema = z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180), z.number().nullable(), z.number().min(0), z.number().min(0).max(1000)])).min(2).max(MAX_POINTS);

const gpsSchema = z.object({
  type: z.enum(["run", "walk"]),
  startedAt: z.string().datetime(),
  durationS: z.number().int().min(10).max(48 * 3600),
  route: routeSchema,
  gpsQuality: z.record(z.string(), z.number()).optional(),
  useDem: z.boolean().optional(),
});

/**
 * Salva corrida/caminhada. O servidor RECALCULA distância, ritmo, splits, elevação e calorias
 * a partir da rota (e do peso mais recente do perfil); valores informados pelo cliente não são confiados.
 */
export async function saveGpsActivity(input: z.input<typeof gpsSchema>): Promise<ActivityState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const p = gpsSchema.safeParse(input);
  if (!p.success) return { error: "Dados da atividade inválidos." };
  const d = p.data;

  const points = unpackRoute(d.route as StoredPoint[], haversine, new Date(d.startedAt).getTime());
  const activeS = (points[points.length - 1]?.at ?? 0) / 1000;
  if (d.durationS < activeS - 1 || d.durationS > activeS + 180) return { error: "Duração inconsistente com o trajeto." };
  const distance = points[points.length - 1]!.d;
  if (distance < 50) return { error: "Distância muito curta para salvar (mín. 50 m)." };
  if (distance / d.durationS > 12.5) return { error: "Velocidade média implausível para corrida/caminhada." };

  const profile = await getProfile(supabase, user.id);
  const weight = currentWeight(await getMeasurements(supabase, user.id, 20), profile);

  let dem: (number | null)[] | null = null;
  if (computeElevation(points).source === "none") dem = await fetchDemElevations(points).catch(() => null);
  const s = summarize({ points, type: d.type, durationS: d.durationS, weightKg: weight, dem });

  const { data, error } = await supabase.from("activities").insert({
    user_id: user.id, type: d.type, started_at: d.startedAt, duration_s: d.durationS, distance_m: Math.round(s.distanceM * 10) / 10,
    avg_pace_s_per_km: s.avgPaceSPerKm != null ? Math.round(s.avgPaceSPerKm * 10) / 10 : null,
    best_pace_s_per_km: s.bestPaceSPerKm != null ? Math.round(s.bestPaceSPerKm * 10) / 10 : null,
    avg_speed_kmh: s.avgSpeedKmh != null ? Math.round(s.avgSpeedKmh * 100) / 100 : null,
    kcal_estimated: s.calories?.grossKcal ?? null, calorie_model: s.calories?.model ?? null, weight_kg_used: weight,
    elevation_gain_m: s.elevation.gainM, elevation_loss_m: s.elevation.lossM, min_alt_m: s.elevation.minAltM != null ? Math.round(s.elevation.minAltM * 10) / 10 : null,
    max_alt_m: s.elevation.maxAltM != null ? Math.round(s.elevation.maxAltM * 10) / 10 : null, elevation_source: s.elevation.source,
    splits: s.splits, route: packRoute(points), gps_quality: d.gpsQuality ?? null, source: "web",
  }).select("id").single();
  if (error) return { error: "Não foi possível salvar a atividade." };
  revalidatePath("/move"); revalidatePath("/dashboard");
  return { ok: true, id: data.id as string };
}

const treadmillSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  distance_km: optNum(0.1, 100, "Distância entre 0,1 e 100 km."),
  duration_min: reqNum(1, 1440, "Duração entre 1 e 1440 minutos."),
  speed_kmh: optNum(1, 30, "Velocidade entre 1 e 30 km/h."),
  incline_pct: optNum(0, 40, "Inclinação entre 0 e 40 %."),
  avg_hr: optNum(40, 230, "Frequência cardíaca entre 40 e 230 bpm."),
});

/** Esteira: o usuário informa dois entre distância/duração/velocidade; o terceiro é derivado. */
export async function saveTreadmillActivity(_: ActivityState, form: FormData): Promise<ActivityState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const p = treadmillSchema.safeParse(Object.fromEntries(form.entries()));
  if (!p.success) return { error: p.error.issues[0]?.message };
  const d = p.data;
  let distanceKm = d.distance_km;
  if (distanceKm == null && d.speed_kmh != null) distanceKm = (d.speed_kmh * d.duration_min) / 60;
  if (distanceKm == null) return { error: "Informe a distância ou a velocidade média." };
  const stats = treadmillStats(distanceKm, d.duration_min)!;
  if (stats.avgSpeedKmh > 30) return { error: "Velocidade média implausível (> 30 km/h)." };

  const profile = await getProfile(supabase, user.id);
  const weight = currentWeight(await getMeasurements(supabase, user.id, 20), profile);
  const age = profile?.birth_date ? ageFromBirthDate(profile.birth_date) : null;
  const durationS = Math.round(d.duration_min * 60);
  const cal = estimateCalories({ type: "treadmill", weightKg: weight, distanceM: distanceKm * 1000, durationS, inclinePct: d.incline_pct ?? 0, avgHeartRate: d.avg_hr, ageYears: age, sex: profile?.sex });
  const startedAt = new Date(`${d.date}T${d.time ?? "12:00"}:00`).toISOString();

  const { data, error } = await supabase.from("activities").insert({
    user_id: user.id, type: "treadmill", started_at: startedAt, duration_s: durationS, distance_m: Math.round(distanceKm * 1000),
    avg_pace_s_per_km: Math.round(stats.paceSPerKm * 10) / 10, avg_speed_kmh: Math.round(stats.avgSpeedKmh * 100) / 100,
    kcal_estimated: cal?.grossKcal ?? null, calorie_model: cal?.model ?? null, weight_kg_used: weight, incline_pct: d.incline_pct ?? 0, avg_heart_rate: d.avg_hr ? Math.round(d.avg_hr) : null,
    elevation_source: "none", source: "manual",
  }).select("id").single();
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/move"); revalidatePath("/dashboard");
  void heartRateCalories; // segunda estimativa é exibida no detalhe
  return { ok: true, id: data.id as string };
}

export async function deleteActivity(id: string): Promise<ActivityState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  await supabase.from("activities").delete().eq("id", z.string().uuid().parse(id)).eq("user_id", user.id);
  revalidatePath("/move"); revalidatePath("/dashboard");
  return { ok: true };
}
