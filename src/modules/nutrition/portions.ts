import type { Macros, NutrientsPer100g, NutritionGoals } from "./types";
import { ZERO_MACROS } from "./types";

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Nutrientes para `grams` gramas. Campos `null` do alimento contam como 0 nas somas e são sinalizados em `missing`. */
export function scaleNutrients(per100: NutrientsPer100g, grams: number): { macros: Macros; missing: (keyof NutrientsPer100g)[] } {
  const f = grams / 100;
  const missing = (["kcal", "protein", "carbs", "fat"] as const).filter((k) => per100[k] == null) as (keyof NutrientsPer100g)[];
  return {
    macros: {
      kcal: Math.round((per100.kcal ?? 0) * f),
      protein: r1((per100.protein ?? 0) * f),
      carbs: r1((per100.carbs ?? 0) * f),
      fat: r1((per100.fat ?? 0) * f),
      fiber: r1((per100.fiber ?? 0) * f),
    },
    missing,
  };
}

export function sumMacros(items: Macros[]): Macros {
  return items.reduce<Macros>(
    (a, m) => ({ kcal: a.kcal + m.kcal, protein: r1(a.protein + m.protein), carbs: r1(a.carbs + m.carbs), fat: r1(a.fat + m.fat), fiber: r1(a.fiber + m.fiber) }),
    { ...ZERO_MACROS },
  );
}

/** kcal a partir de macros (4/4/9) — usado para checar consistência de dados importados. */
export function kcalFromMacros(m: { protein: number; carbs: number; fat: number }): number {
  return m.protein * 4 + m.carbs * 4 + m.fat * 9;
}

export interface GoalShare {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

/** Participação (%) da porção nas metas diárias. null se não há meta. */
export function shareOfGoals(m: Macros, goals: NutritionGoals | null): GoalShare {
  const pct = (v: number, g?: number) => (g && g > 0 ? Math.round((v / g) * 100) : null);
  return { kcal: pct(m.kcal, goals?.kcal), protein: pct(m.protein, goals?.protein), carbs: pct(m.carbs, goals?.carbs), fat: pct(m.fat, goals?.fat) };
}

export interface PortionScenario {
  grams: number;
  label: string;
  macros: Macros;
  share: GoalShare;
  /** metas restantes do dia depois desta porção (pode ficar negativo) */
  remainingAfter: { kcal: number; protein: number; carbs: number; fat: number } | null;
}

export function simulatePortions(
  per100: NutrientsPer100g,
  gramsList: { grams: number; label: string }[],
  goals: NutritionGoals | null,
  consumedToday: Macros,
): PortionScenario[] {
  return gramsList
    .filter((g) => g.grams > 0)
    .map(({ grams, label }) => {
      const { macros } = scaleNutrients(per100, grams);
      return {
        grams, label, macros,
        share: shareOfGoals(macros, goals),
        remainingAfter: goals
          ? {
              kcal: Math.round(goals.kcal - consumedToday.kcal - macros.kcal),
              protein: r1(goals.protein - consumedToday.protein - macros.protein),
              carbs: r1(goals.carbs - consumedToday.carbs - macros.carbs),
              fat: r1(goals.fat - consumedToday.fat - macros.fat),
            }
          : null,
      };
    });
}

/**
 * Cenário matemático (NÃO é prescrição): quantos gramas deste alimento caberiam nas calorias
 * ainda não registradas hoje, se a pessoa quisesse usar `fractionOfRemaining` do saldo.
 * Retorna null sem meta, sem kcal do alimento ou sem saldo.
 */
export function gramsToFillRemaining(per100: NutrientsPer100g, goals: NutritionGoals | null, consumedToday: Macros, fractionOfRemaining = 1): number | null {
  if (!goals || !per100.kcal || per100.kcal <= 0) return null;
  const remaining = goals.kcal - consumedToday.kcal;
  if (remaining <= 0) return null;
  return Math.round(((remaining * fractionOfRemaining) / per100.kcal) * 100);
}

/** Converte medida caseira → gramas (quando o alimento define porção). */
export function servingsToGrams(servings: number, servingSizeG: number | null | undefined): number | null {
  return servingSizeG && servingSizeG > 0 ? Math.round(servings * servingSizeG * 10) / 10 : null;
}

/** Ajusta receita para outro número de porções (escala linear dos ingredientes e do total). */
export function scaleServings(value: number, fromServings: number, toServings: number): number {
  if (!(fromServings > 0) || !(toServings > 0)) return value;
  return (value / fromServings) * toServings;
}
