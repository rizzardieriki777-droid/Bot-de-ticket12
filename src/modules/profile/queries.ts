import type { SupabaseClient } from "@supabase/supabase-js";
import type { Measurement, Profile } from "./types";

export async function getProfile(supabase: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return (data as Profile | null) ?? null;
}

export async function getMeasurements(supabase: SupabaseClient, userId: string, limit = 400): Promise<Measurement[]> {
  const { data } = await supabase
    .from("body_measurements").select("*").eq("user_id", userId)
    .order("measured_on", { ascending: false }).order("created_at", { ascending: false }).limit(limit);
  return (data as Measurement[] | null) ?? [];
}

/** Peso atual = pesagem mais recente; sem pesagens, o peso inicial do perfil. */
export function currentWeight(measurements: Measurement[], profile: Profile | null): number | null {
  const w = measurements.find((m) => m.weight_kg != null)?.weight_kg;
  return w != null ? Number(w) : profile?.start_weight_kg != null ? Number(profile.start_weight_kg) : null;
}
