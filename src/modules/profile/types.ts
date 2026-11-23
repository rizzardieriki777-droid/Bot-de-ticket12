import type { ActivityLevel, Objective } from "@/modules/nutrition/energy";
import type { NutritionGoals, Sex } from "@/modules/nutrition/types";

export interface Profile {
  id: string;
  display_name: string | null;
  birth_date: string | null;
  sex: Sex | null;
  height_cm: number | null;
  start_weight_kg: number | null;
  goal_weight_kg: number | null;
  objective: Objective | null;
  activity_level: ActivityLevel | null;
  personal_goals: string | null;
  has_nutritional_followup: boolean;
  practices_activity: boolean;
  dietary_restrictions: string[];
  timezone: string;
  goal_kcal: number | null;
  goal_protein_g: number | null;
  goal_carbs_g: number | null;
  goal_fat_g: number | null;
  goals_source: NutritionGoals["source"] | null;
  water_goal_ml: number;
  onboarded_at: string | null;
}

export interface Measurement {
  id: string;
  measured_on: string;
  weight_kg: number | null;
  waist_cm: number | null;
  abdomen_cm: number | null;
  hip_cm: number | null;
  chest_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  calf_cm: number | null;
  note: string | null;
}

export const MEASURE_FIELDS = [
  { key: "waist_cm", label: "Cintura" },
  { key: "abdomen_cm", label: "Abdômen" },
  { key: "hip_cm", label: "Quadril" },
  { key: "chest_cm", label: "Peito" },
  { key: "arm_cm", label: "Braços" },
  { key: "thigh_cm", label: "Coxas" },
  { key: "calf_cm", label: "Panturrilhas" },
] as const;
export type MeasureKey = (typeof MEASURE_FIELDS)[number]["key"];

export function goalsFromProfile(p: Profile): NutritionGoals | null {
  if (p.goal_kcal && p.goal_protein_g != null && p.goal_carbs_g != null && p.goal_fat_g != null) {
    return { kcal: p.goal_kcal, protein: p.goal_protein_g, carbs: p.goal_carbs_g, fat: p.goal_fat_g, source: p.goals_source ?? "manual" };
  }
  return null;
}
