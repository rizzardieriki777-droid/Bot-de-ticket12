import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityType } from "./types";

export interface ActivityRow {
  id: string; type: ActivityType; started_at: string; duration_s: number; distance_m: number;
  avg_pace_s_per_km: number | null; best_pace_s_per_km: number | null; avg_speed_kmh: number | null;
  kcal_estimated: number | null; calorie_model: string | null; weight_kg_used: number | null;
  elevation_gain_m: number | null; elevation_loss_m: number | null; min_alt_m: number | null; max_alt_m: number | null;
  elevation_source: "gps" | "dem" | "none" | null; incline_pct: number | null; avg_heart_rate: number | null;
  splits: { km: number; distanceM: number; durationS: number; paceSPerKm: number; elevationGainM: number | null; partial: boolean }[] | null;
  route: [number, number, number | null, number, number][] | null; gps_quality: Record<string, number> | null; source: string;
}

export const TYPE_LABEL: Record<ActivityType, string> = { run: "Corrida", walk: "Caminhada", treadmill: "Esteira" };

export async function getRecentActivities(supabase: SupabaseClient, userId: string, limit = 30): Promise<ActivityRow[]> {
  const { data } = await supabase.from("activities").select("id,type,started_at,duration_s,distance_m,avg_pace_s_per_km,best_pace_s_per_km,avg_speed_kmh,kcal_estimated,elevation_gain_m,source").eq("user_id", userId).order("started_at", { ascending: false }).limit(limit);
  return (data as ActivityRow[] | null) ?? [];
}

export async function getActivity(supabase: SupabaseClient, id: string): Promise<ActivityRow | null> {
  const { data } = await supabase.from("activities").select("*").eq("id", id).maybeSingle();
  return (data as ActivityRow | null) ?? null;
}

/** Recordes pessoais por modalidade (somente atividades salvas). */
export async function getRecords(supabase: SupabaseClient, userId: string, type: ActivityType) {
  const [longest, pace, split, climb] = await Promise.all([
    supabase.from("activities").select("distance_m").eq("user_id", userId).eq("type", type).order("distance_m", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("activities").select("avg_pace_s_per_km").eq("user_id", userId).eq("type", type).gte("distance_m", 1000).not("avg_pace_s_per_km", "is", null).order("avg_pace_s_per_km").limit(1).maybeSingle(),
    supabase.from("activities").select("best_pace_s_per_km").eq("user_id", userId).eq("type", type).not("best_pace_s_per_km", "is", null).order("best_pace_s_per_km").limit(1).maybeSingle(),
    supabase.from("activities").select("elevation_gain_m").eq("user_id", userId).eq("type", type).not("elevation_gain_m", "is", null).order("elevation_gain_m", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return {
    longestM: longest.data?.distance_m != null ? Number(longest.data.distance_m) : null,
    bestAvgPace: pace.data?.avg_pace_s_per_km != null ? Number(pace.data.avg_pace_s_per_km) : null,
    bestKmPace: split.data?.best_pace_s_per_km != null ? Number(split.data.best_pace_s_per_km) : null,
    maxClimbM: climb.data?.elevation_gain_m != null ? Number(climb.data.elevation_gain_m) : null,
  };
}
