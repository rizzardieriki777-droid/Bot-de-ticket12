"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { optNum, reqNum, validTimeZone } from "@/lib/form";
import { todayIn } from "@/lib/dates";
import { ageFromBirthDate, estimateGoals, estimateWaterGoalMl } from "@/modules/nutrition/energy";
import { CONSENT_DEFS, POLICY_VERSION } from "@/modules/auth/consent";
import { currentWeight, getMeasurements, getProfile } from "./queries";

export interface FormState { ok?: boolean; error?: string }

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

const profileSchema = z.object({
  name: z.string().trim().min(1, "Informe seu nome.").max(80),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de nascimento inválida."),
  sex: z.enum(["female", "male", "unspecified"]),
  height_cm: reqNum(80, 250, "Altura entre 80 e 250 cm."),
  goal_weight_kg: optNum(25, 400, "Peso desejado entre 25 e 400 kg."),
  objective: z.enum(["lose", "maintain", "gain"]),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  personal_goals: z.string().trim().max(500).optional(),
  dietary_restrictions: z.string().trim().max(300).optional(),
});

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  const parsed = profileSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  if (ageFromBirthDate(d.birth_date) == null) return { error: "Data de nascimento inválida." };
  const { error } = await supabase.from("profiles").update({
    display_name: d.name, birth_date: d.birth_date, sex: d.sex, height_cm: d.height_cm, goal_weight_kg: d.goal_weight_kg ?? null,
    objective: d.objective, activity_level: d.activity_level, personal_goals: d.personal_goals || null,
    dietary_restrictions: (d.dietary_restrictions ?? "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 20),
    has_nutritional_followup: form.get("has_nutritional_followup") === "on",
    practices_activity: form.get("practices_activity") === "on",
    timezone: validTimeZone(form.get("timezone")),
  }).eq("id", user.id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const goalsSchema = z.object({
  kcal: reqNum(800, 8000, "Calorias entre 800 e 8000."),
  protein: reqNum(0, 500, "Proteína entre 0 e 500 g."),
  carbs: reqNum(0, 1000, "Carboidratos entre 0 e 1000 g."),
  fat: reqNum(0, 400, "Gorduras entre 0 e 400 g."),
  water: reqNum(500, 10000, "Meta de água entre 500 e 10000 ml."),
  source: z.enum(["manual", "professional"]),
});

export async function updateGoals(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  const p = goalsSchema.safeParse(Object.fromEntries(form.entries()));
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { error } = await supabase.from("profiles").update({
    goal_kcal: Math.round(p.data.kcal), goal_protein_g: Math.round(p.data.protein), goal_carbs_g: Math.round(p.data.carbs),
    goal_fat_g: Math.round(p.data.fat), water_goal_ml: Math.round(p.data.water), goals_source: p.data.source,
  }).eq("id", user.id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Recalcula metas ESTIMADAS a partir do peso atual (substitui metas manuais — ação explícita do usuário). */
export async function recalcEstimatedGoals(): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  const profile = await getProfile(supabase, user.id);
  if (!profile) return { error: "Perfil não encontrado." };
  const weight = currentWeight(await getMeasurements(supabase, user.id, 30), profile);
  const age = profile.birth_date ? ageFromBirthDate(profile.birth_date) : null;
  const plan = estimateGoals({ weightKg: weight, heightCm: profile.height_cm, age, sex: profile.sex, level: profile.activity_level ?? "light", objective: profile.objective ?? "maintain" });
  if (!plan) return { error: "Faltam dados (peso, altura ou data de nascimento) para estimar." };
  await supabase.from("profiles").update({
    goal_kcal: plan.kcal, goal_protein_g: plan.protein, goal_carbs_g: plan.carbs, goal_fat_g: plan.fat, goals_source: "estimated", water_goal_ml: estimateWaterGoalMl(weight),
  }).eq("id", user.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveConsents(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  if (form.get("consent_health_data") !== "on") return { error: "O consentimento de dados de saúde é necessário para usar o app. Para encerrar o uso, exclua sua conta." };
  const { error } = await supabase.from("consents").upsert(
    CONSENT_DEFS.map((c) => ({ user_id: user.id, kind: c.kind, granted: form.get(`consent_${c.kind}`) === "on", policy_version: POLICY_VERSION, updated_at: new Date().toISOString() })),
  );
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/settings");
  return { ok: true };
}

const medSchema = z.object({ kind: z.enum(["tirzepatide", "other"]), name: z.string().trim().min(1, "Informe o nome.").max(120), dose: z.string().trim().max(80).optional() });
export async function addMedication(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  const p = medSchema.safeParse(Object.fromEntries(form.entries()));
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { error } = await supabase.from("medications").insert({ user_id: user.id, kind: p.data.kind, name: p.data.name, dose: p.data.dose || null });
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/settings");
  return { ok: true };
}
export async function removeMedication(id: string): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  await supabase.from("medications").delete().eq("id", z.string().uuid().parse(id));
  revalidatePath("/settings");
  return { ok: true };
}

const measureSchema = z.object({
  measured_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weight_kg: optNum(25, 400, "Peso entre 25 e 400 kg."),
  waist_cm: optNum(20, 300, "Cintura inválida."), abdomen_cm: optNum(20, 300, "Abdômen inválido."), hip_cm: optNum(20, 300, "Quadril inválido."),
  chest_cm: optNum(20, 300, "Peito inválido."), arm_cm: optNum(10, 100, "Braço inválido."), thigh_cm: optNum(20, 150, "Coxa inválida."), calf_cm: optNum(10, 100, "Panturrilha inválida."),
  note: z.string().trim().max(500).optional(),
});
export async function addMeasurement(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  const p = measureSchema.safeParse(Object.fromEntries(form.entries()));
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { measured_on, note, ...vals } = p.data;
  if (Object.values(vals).every((v) => v == null)) return { error: "Informe ao menos um valor (peso ou medida)." };
  if (measured_on > todayIn("Pacific/Kiritimati")) return { error: "Data no futuro." };
  const { error } = await supabase.from("body_measurements").insert({ user_id: user.id, measured_on, note: note || null, ...Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, v ?? null])) });
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: true };
}
export async function removeMeasurement(id: string): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  await supabase.from("body_measurements").delete().eq("id", z.string().uuid().parse(id));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function savePhotoRecord(path: string, angle: "front" | "side" | "back" | "other", takenOn: string): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  if (!path.startsWith(`${user.id}/`)) return { error: "Caminho inválido." };
  const { data: c } = await supabase.from("consents").select("granted").eq("user_id", user.id).eq("kind", "progress_photos").maybeSingle();
  if (!c?.granted) return { error: "Ative o consentimento de fotos em Configurações." };
  const { error } = await supabase.from("progress_photos").insert({ user_id: user.id, storage_path: path, angle, taken_on: takenOn });
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/body");
  return { ok: true };
}

export async function removePhoto(id: string): Promise<FormState> {
  const { supabase, user } = await requireUser();
  if (!user) return { error: "Sessão expirada." };
  const { data } = await supabase.from("progress_photos").select("storage_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (data?.storage_path) await supabase.storage.from("progress-photos").remove([data.storage_path]);
  await supabase.from("progress_photos").delete().eq("id", id);
  revalidatePath("/body");
  return { ok: true };
}
