import { kcalFromMacros } from "@/modules/nutrition/portions";
import type { FoodInsert } from "./types";

export type RejectCode =
  | "no_name" | "invalid_barcode" | "no_core_nutrients" | "kcal_out_of_range" | "macros_exceed_100g"
  | "sugars_exceed_carbs" | "satfat_exceeds_fat" | "energy_inconsistent" | "fiber_exceeds_carbs";

/**
 * Portões de qualidade para dados importados. Dados que não fecham fisicamente são REJEITADOS
 * (melhor ausente do que errado numa ferramenta de nutrição).
 */
export function validateFood(f: Pick<FoodInsert, "name" | "barcode" | "kcal_100g" | "protein_100g" | "carbs_100g" | "fat_100g" | "sugars_100g" | "saturated_fat_100g" | "fiber_100g">): RejectCode | null {
  if (!f.name || f.name.trim().length < 2) return "no_name";
  const { kcal_100g: kcal, protein_100g: p, carbs_100g: c, fat_100g: fat } = f;
  if (kcal == null || p == null || c == null || fat == null) return "no_core_nutrients";
  if (kcal < 0 || kcal > 950) return "kcal_out_of_range";
  if (p + c + fat > 101.5) return "macros_exceed_100g"; // tolerância de arredondamento
  if (f.sugars_100g != null && f.sugars_100g > c + 0.6) return "sugars_exceed_carbs";
  if (f.fiber_100g != null && f.fiber_100g > c + 0.6) return "fiber_exceeds_carbs";
  if (f.saturated_fat_100g != null && f.saturated_fat_100g > fat + 0.6) return "satfat_exceeds_fat";
  // kcal declarada vs. calculada pelos macros (4/4/9). Álcool, polióis e fibra explicam diferenças moderadas.
  const calc = kcalFromMacros({ protein: p, carbs: c, fat });
  const tol = Math.max(35, calc * 0.3);
  if (Math.abs(kcal - calc) > tol) return "energy_inconsistent";
  return null;
}
