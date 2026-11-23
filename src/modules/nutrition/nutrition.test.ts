import { describe, expect, it } from "vitest";
import { ageFromBirthDate, bmr, estimateGoals, estimateWaterGoalMl, bmi } from "./energy";
import { scaleNutrients, sumMacros, shareOfGoals, simulatePortions, gramsToFillRemaining, scaleServings } from "./portions";

describe("energia", () => {
  it("idade calculada com aniversário ainda não ocorrido", () => {
    expect(ageFromBirthDate("1990-06-15", new Date("2026-06-14T12:00:00"))).toBe(35);
    expect(ageFromBirthDate("1990-06-15", new Date("2026-06-15T12:00:00"))).toBe(36);
    expect(ageFromBirthDate("lixo")).toBeNull();
  });
  it("Mifflin-St Jeor: homem 80 kg, 180 cm, 30 a = 1780", () => {
    expect(bmr({ weightKg: 80, heightCm: 180, age: 30, sex: "male" })).toBe(1780);
    expect(bmr({ weightKg: 65, heightCm: 165, age: 30, sex: "female" })).toBe(1370);
    expect(bmr({ weightKg: 65, heightCm: null, age: 30, sex: "female" })).toBeNull();
  });
  it("metas estimadas: emagrecer reduz ~15 % e respeita piso", () => {
    const keep = estimateGoals({ weightKg: 80, heightCm: 180, age: 30, sex: "male", level: "moderate", objective: "maintain" })!;
    const lose = estimateGoals({ weightKg: 80, heightCm: 180, age: 30, sex: "male", level: "moderate", objective: "lose" })!;
    expect(lose.kcal).toBe(Math.round(keep.kcal * 0.85));
    expect(lose.source).toBe("estimated");
    const tiny = estimateGoals({ weightKg: 45, heightCm: 150, age: 60, sex: "female", level: "sedentary", objective: "lose" })!;
    expect(tiny.kcal).toBeGreaterThanOrEqual(1200);
    expect(tiny.notes.join(" ")).toMatch(/piso/);
  });
  it("sem dados não estima", () => {
    expect(estimateGoals({ weightKg: null, heightCm: 170, age: 30, sex: "male", level: "light", objective: "maintain" })).toBeNull();
  });
  it("IMC e meta de água", () => {
    expect(bmi(80, 180)!).toBeCloseTo(24.69, 1);
    expect(estimateWaterGoalMl(70)).toBe(2450);
    expect(estimateWaterGoalMl(null)).toBe(2000);
  });
});

describe("porções", () => {
  const oats = { kcal: 394, protein: 13.9, carbs: 66.6, sugars: 1, fat: 8.5, saturatedFat: 1.5, fiber: 9.1, sodium: 2 };
  it("80 g de aveia", () => {
    const { macros } = scaleNutrients(oats, 80);
    expect(macros.kcal).toBe(315);
    expect(macros.protein).toBeCloseTo(11.1, 1);
    expect(macros.carbs).toBeCloseTo(53.3, 1);
  });
  it("campos nulos são reportados como ausentes (não viram dado inventado)", () => {
    const { missing } = scaleNutrients({ ...oats, fat: null }, 100);
    expect(missing).toContain("fat");
  });
  it("participação nas metas e simulação", () => {
    const goals = { kcal: 2000, protein: 120, carbs: 220, fat: 60, source: "estimated" as const };
    const { macros } = scaleNutrients(oats, 80);
    expect(shareOfGoals(macros, goals).kcal).toBe(16);
    expect(shareOfGoals(macros, null).kcal).toBeNull();
    const sims = simulatePortions(oats, [{ grams: 40, label: "40 g" }, { grams: 80, label: "80 g" }], goals, { kcal: 1500, protein: 90, carbs: 150, fat: 40, fiber: 10 });
    expect(sims).toHaveLength(2);
    expect(sims[1]!.remainingAfter!.kcal).toBe(2000 - 1500 - 315);
    expect(gramsToFillRemaining(oats, goals, { kcal: 1500, protein: 0, carbs: 0, fat: 0, fiber: 0 })).toBe(127);
    expect(gramsToFillRemaining(oats, goals, { kcal: 2100, protein: 0, carbs: 0, fat: 0, fiber: 0 })).toBeNull();
  });
  it("soma de macros e escala de porções", () => {
    expect(sumMacros([{ kcal: 100, protein: 1.1, carbs: 2, fat: 3, fiber: 0 }, { kcal: 50, protein: 2.2, carbs: 1, fat: 0, fiber: 1 }]).protein).toBeCloseTo(3.3, 5);
    expect(scaleServings(200, 4, 6)).toBe(300);
  });
});
