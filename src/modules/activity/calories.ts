import type { ActivityType } from "./types";

/**
 * Estimativa energética de caminhada/corrida.
 *
 * Método: equações metabólicas do ACSM (Guidelines for Exercise Testing and Prescription).
 *   Caminhada: VO₂ = 0,1·v + 1,8·v·g + 3,5
 *   Corrida:   VO₂ = 0,2·v + 0,9·v·g + 3,5
 * (v em m/min, g = inclinação em fração, VO₂ em ml·kg⁻¹·min⁻¹).
 * Integrando no tempo, v·g·t = ganho de elevação e v·t = distância:
 *   ml/kg = c_h·distância_m + c_v·ganho_m + 3,5·minutos
 * Energia: 1 L de O₂ ≈ 5 kcal.
 *
 * É uma ESTIMATIVA: GPS e peso não medem gasto energético. Erro típico de ±10–20 %.
 * Opcionalmente, com frequência cardíaca, usa-se a regressão de Keytel et al. (2005) como segunda estimativa.
 */

export type CalorieModel = "acsm_walking" | "acsm_running";

export interface CalorieInput {
  type: ActivityType;
  weightKg: number | null | undefined;
  distanceM: number;
  durationS: number;
  /** ganho acumulado (m). Em esteira, deixe indefinido e informe inclinePct. */
  elevationGainM?: number | null;
  /** esteira: inclinação em % */
  inclinePct?: number | null;
  avgHeartRate?: number | null;
  ageYears?: number | null;
  sex?: "female" | "male" | "unspecified" | null;
}

export interface CalorieResult {
  /** kcal totais (gasto bruto, inclui metabolismo de repouso no período) */
  grossKcal: number;
  /** kcal acima do repouso (custo do exercício) */
  netKcal: number;
  model: CalorieModel;
  /** estimativa alternativa por frequência cardíaca (Keytel), se dados suficientes */
  heartRateKcal: number | null;
  isEstimate: true;
  notes: string[];
}

const KCAL_PER_L_O2 = 5;

export function pickModel(type: ActivityType, speedMPerMin: number): CalorieModel {
  if (type === "run") return speedMPerMin < 80 ? "acsm_walking" : "acsm_running"; // < 4,8 km/h: andar
  if (type === "walk") return speedMPerMin > 125 ? "acsm_running" : "acsm_walking"; // > 7,5 km/h: correndo
  // esteira: pela velocidade (≥ 6,5 km/h ≈ 108 m/min tratado como corrida)
  return speedMPerMin >= 108 ? "acsm_running" : "acsm_walking";
}

export function estimateCalories(input: CalorieInput): CalorieResult | null {
  const w = input.weightKg;
  if (!w || !Number.isFinite(w) || w <= 0) return null; // sem peso, sem estimativa (não inventar)
  if (!(input.durationS > 0) || !(input.distanceM >= 0)) return null;

  const minutes = input.durationS / 60;
  const speedMPerMin = input.distanceM / minutes;
  const model = pickModel(input.type, speedMPerMin);
  const horizontal = model === "acsm_running" ? 0.2 : 0.1;
  const vertical = model === "acsm_running" ? 0.9 : 1.8;

  const notes: string[] = [];
  let gain = input.elevationGainM ?? 0;
  if (input.type === "treadmill") {
    const incline = Math.max(0, Math.min(40, input.inclinePct ?? 0));
    gain = input.distanceM * (incline / 100);
    if (input.inclinePct == null) notes.push("Inclinação não informada: considerada 0 %.");
  } else if (input.elevationGainM == null) {
    notes.push("Sem dados confiáveis de elevação: custo da subida não incluído.");
  }
  // Descidas não reduzem o custo no modelo ACSM; só contamos subida.
  const exerciseMlPerKg = horizontal * input.distanceM + vertical * gain;
  const restingMlPerKg = 3.5 * minutes;

  const toKcal = (mlPerKg: number) => (mlPerKg * w * KCAL_PER_L_O2) / 1000;
  const net = toKcal(exerciseMlPerKg);
  const gross = toKcal(exerciseMlPerKg + restingMlPerKg);

  if (model === "acsm_walking" && speedMPerMin > 100) notes.push("Velocidade acima da faixa de validade da equação de caminhada (≈6 km/h); erro maior.");
  if (model === "acsm_running" && speedMPerMin < 134) notes.push("Velocidade abaixo da faixa típica da equação de corrida (≈8 km/h); erro maior.");

  return {
    grossKcal: Math.round(gross),
    netKcal: Math.round(net),
    model,
    heartRateKcal: heartRateCalories(input),
    isEstimate: true,
    notes,
  };
}

/** Keytel et al. (2005). Faixa de validade ≈ 90–190 bpm; exige sexo, idade e peso. */
export function heartRateCalories(i: Pick<CalorieInput, "avgHeartRate" | "ageYears" | "sex" | "weightKg" | "durationS">): number | null {
  const { avgHeartRate: hr, ageYears: age, sex, weightKg: w, durationS } = i;
  if (!hr || !age || !w || !durationS || (sex !== "male" && sex !== "female")) return null;
  if (hr < 90 || hr > 200) return null;
  const perMin =
    sex === "male"
      ? (-55.0969 + 0.6309 * hr + 0.1988 * w + 0.2017 * age) / 4.184
      : (-20.4022 + 0.4472 * hr - 0.1263 * w + 0.074 * age) / 4.184;
  const total = perMin * (durationS / 60);
  return total > 0 ? Math.round(total) : null;
}

/** Esteira: ritmo e velocidade a partir de distância e duração informadas. */
export function treadmillStats(distanceKm: number, durationMin: number) {
  if (!(distanceKm > 0) || !(durationMin > 0)) return null;
  const paceSPerKm = (durationMin * 60) / distanceKm;
  return { paceSPerKm, avgSpeedKmh: distanceKm / (durationMin / 60) };
}
