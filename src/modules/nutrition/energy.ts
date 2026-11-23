import type { NutritionGoals, Sex } from "./types";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type Objective = "lose" | "maintain" | "gain";

export const ACTIVITY_LEVELS: { id: ActivityLevel; label: string; factor: number }[] = [
  { id: "sedentary", label: "Sedentário (pouco ou nenhum exercício)", factor: 1.2 },
  { id: "light", label: "Leve (1–3 dias/semana)", factor: 1.375 },
  { id: "moderate", label: "Moderado (3–5 dias/semana)", factor: 1.55 },
  { id: "active", label: "Ativo (6–7 dias/semana)", factor: 1.725 },
  { id: "very_active", label: "Muito ativo (treino intenso diário)", factor: 1.9 },
];

export function ageFromBirthDate(birthDate: string | Date, today: Date = new Date()): number | null {
  const b = typeof birthDate === "string" ? new Date(`${birthDate}T00:00:00`) : birthDate;
  if (Number.isNaN(b.getTime())) return null;
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

export function bmi(weightKg: number, heightCm: number): number | null {
  if (!(weightKg > 0) || !(heightCm > 0)) return null;
  const h = heightCm / 100;
  return weightKg / (h * h);
}

/**
 * Taxa metabólica basal — Mifflin‑St Jeor (1990).
 * `unspecified` usa a média das duas constantes (estimativa mais conservadora).
 * Retorna null se faltar dado.
 */
export function bmr(p: { weightKg?: number | null; heightCm?: number | null; age?: number | null; sex?: Sex | null }): number | null {
  const { weightKg: w, heightCm: h, age, sex } = p;
  if (!w || !h || age == null) return null;
  const base = 10 * w + 6.25 * h - 5 * age;
  const c = sex === "male" ? 5 : sex === "female" ? -161 : -78;
  return Math.round(base + c);
}

export function tdee(bmrKcal: number, level: ActivityLevel): number {
  const f = ACTIVITY_LEVELS.find((l) => l.id === level)?.factor ?? 1.2;
  return Math.round(bmrKcal * f);
}

/** Piso de segurança: nunca sugerir meta calórica abaixo disto automaticamente. */
export const MIN_ESTIMATED_KCAL = { female: 1200, male: 1500, unspecified: 1350 } as const;

export interface EstimateInput {
  weightKg: number | null | undefined;
  heightCm: number | null | undefined;
  age: number | null | undefined;
  sex: Sex | null | undefined;
  level: ActivityLevel;
  objective: Objective;
}

export interface EstimatedPlan extends NutritionGoals {
  bmr: number;
  tdee: number;
  notes: string[];
}

/**
 * Metas INICIAIS e ESTIMADAS (editáveis). Não constituem prescrição:
 * déficit de ~15 % para emagrecer, superávit de ~10 % para ganho, proteína 1,6 g/kg,
 * gordura 27 % das calorias, carboidratos no restante.
 */
export function estimateGoals(i: EstimateInput): EstimatedPlan | null {
  const b = bmr({ weightKg: i.weightKg, heightCm: i.heightCm, age: i.age, sex: i.sex });
  if (b == null || !i.weightKg) return null;
  const t = tdee(b, i.level);
  const notes: string[] = ["Estimativa inicial por Mifflin‑St Jeor. Ajuste conforme orientação do seu nutricionista."];
  let kcal = t;
  if (i.objective === "lose") kcal = Math.round(t * 0.85);
  if (i.objective === "gain") kcal = Math.round(t * 1.1);
  const floor = MIN_ESTIMATED_KCAL[i.sex ?? "unspecified"];
  if (kcal < floor) {
    kcal = floor;
    notes.push(`Meta elevada ao piso de segurança de ${floor} kcal. Metas abaixo disso devem ser definidas por profissional de saúde.`);
  }
  const protein = Math.round(1.6 * i.weightKg);
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, source: "estimated", bmr: b, tdee: t, notes };
}

/** Meta de água inicial: 35 ml/kg, arredondada a 50 ml. Valor genérico e editável. */
export function estimateWaterGoalMl(weightKg: number | null | undefined): number {
  if (!weightKg) return 2000;
  return Math.max(1500, Math.min(4500, Math.round((weightKg * 35) / 50) * 50));
}
