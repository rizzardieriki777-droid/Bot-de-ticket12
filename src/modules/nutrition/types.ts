export type Sex = "female" | "male" | "unspecified";
export type MealSlot = "breakfast" | "morning_snack" | "lunch" | "afternoon_snack" | "dinner" | "supper";
export const MEAL_SLOTS: { id: MealSlot; label: string }[] = [
  { id: "breakfast", label: "Café da manhã" },
  { id: "morning_snack", label: "Lanche da manhã" },
  { id: "lunch", label: "Almoço" },
  { id: "afternoon_snack", label: "Lanche da tarde" },
  { id: "dinner", label: "Jantar" },
  { id: "supper", label: "Ceia" },
];

/** Valores nutricionais por 100 g. `null` = dado não informado pela fonte (diferente de zero). */
export interface NutrientsPer100g {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  sugars: number | null;
  fat: number | null;
  saturatedFat: number | null;
  fiber: number | null;
  /** mg */
  sodium: number | null;
}

/** Macros de uma quantidade concreta. */
export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}
export const ZERO_MACROS: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

export type GoalsSource = "estimated" | "manual" | "professional";

export interface NutritionGoals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: GoalsSource;
}
