"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { optNum, reqNum, validTimeZone } from "@/lib/form";
import { todayIn } from "@/lib/dates";
import { ageFromBirthDate, estimateGoals, estimateWaterGoalMl } from "@/modules/nutrition/energy";
import { CONSENT_DEFS, POLICY_VERSION } from "@/modules/auth/consent";

export interface OnboardingState { error?: string; field?: string }

const schema = z.object({
  name: z.string().trim().min(1, "Informe seu nome.").max(80),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data de nascimento."),
  sex: z.enum(["female", "male", "unspecified"]),
  height_cm: reqNum(80, 250, "Altura entre 80 e 250 cm."),
  weight_kg: reqNum(25, 400, "Peso atual entre 25 e 400 kg."),
  start_weight_kg: optNum(25, 400, "Peso inicial entre 25 e 400 kg."),
  goal_weight_kg: optNum(25, 400, "Peso desejado entre 25 e 400 kg."),
  objective: z.enum(["lose", "maintain", "gain"]),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  personal_goals: z.string().trim().max(500).optional(),
  waist_cm: optNum(20, 300, "Cintura inválida."), abdomen_cm: optNum(20, 300, "Abdômen inválido."),
  hip_cm: optNum(20, 300, "Quadril inválido."), chest_cm: optNum(20, 300, "Peito inválido."),
  arm_cm: optNum(10, 100, "Braço inválido."), thigh_cm: optNum(20, 150, "Coxa inválida."), calf_cm: optNum(10, 100, "Panturrilha inválida."),
  tirzepatide_dose: z.string().trim().max(80).optional(),
  other_medications: z.string().trim().max(300).optional(),
  dietary_restrictions: z.string().trim().max(300).optional(),
});

export async function completeOnboarding(_: OnboardingState, form: FormData): Promise<OnboardingState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const raw = Object.fromEntries(form.entries());
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue?.message ?? "Dados inválidos.", field: String(issue?.path[0] ?? "") };
  }
  const d = parsed.data;
  if (form.get("consent_health_data") !== "on") return { error: "O consentimento para tratamento de dados de saúde é necessário para usar o ZENNVY.", field: "consent" };

  const age = ageFromBirthDate(d.birth_date);
  if (age == null || age < 13) return { error: "Informe uma data de nascimento válida (mínimo 13 anos).", field: "birth_date" };

  const tz = validTimeZone(form.get("timezone"));
  const plan = estimateGoals({ weightKg: d.weight_kg, heightCm: d.height_cm, age, sex: d.sex, level: d.activity_level, objective: d.objective });
  const restrictions = (d.dietary_restrictions ?? "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 20);

  const { error: pErr } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: d.name, birth_date: d.birth_date, sex: d.sex, height_cm: d.height_cm,
    start_weight_kg: d.start_weight_kg ?? d.weight_kg, goal_weight_kg: d.goal_weight_kg ?? null,
    objective: d.objective, activity_level: d.activity_level, personal_goals: d.personal_goals || null,
    has_nutritional_followup: form.get("has_nutritional_followup") === "on",
    practices_activity: form.get("practices_activity") === "on",
    dietary_restrictions: restrictions, timezone: tz,
    goal_kcal: plan?.kcal ?? null, goal_protein_g: plan?.protein ?? null, goal_carbs_g: plan?.carbs ?? null, goal_fat_g: plan?.fat ?? null,
    goals_source: plan ? "estimated" : null,
    water_goal_ml: estimateWaterGoalMl(d.weight_kg),
    onboarded_at: new Date().toISOString(),
  });
  if (pErr) return { error: "Não foi possível salvar seu perfil. Tente novamente." };

  await supabase.from("body_measurements").insert({
    user_id: user.id, measured_on: todayIn(tz), weight_kg: d.weight_kg,
    waist_cm: d.waist_cm ?? null, abdomen_cm: d.abdomen_cm ?? null, hip_cm: d.hip_cm ?? null, chest_cm: d.chest_cm ?? null,
    arm_cm: d.arm_cm ?? null, thigh_cm: d.thigh_cm ?? null, calf_cm: d.calf_cm ?? null, note: "Registro inicial",
  });

  const meds: { user_id: string; kind: string; name: string; dose: string | null }[] = [];
  if (form.get("uses_tirzepatide") === "yes") meds.push({ user_id: user.id, kind: "tirzepatide", name: "Tirzepatida (Mounjaro)", dose: d.tirzepatide_dose || null });
  if (d.other_medications) meds.push({ user_id: user.id, kind: "other", name: d.other_medications.slice(0, 120), dose: null });
  if (meds.length) await supabase.from("medications").insert(meds);

  await supabase.from("consents").upsert(
    CONSENT_DEFS.map((c) => ({ user_id: user.id, kind: c.kind, granted: form.get(`consent_${c.kind}`) === "on", policy_version: POLICY_VERSION, updated_at: new Date().toISOString() })),
  );

  redirect("/dashboard");
}
