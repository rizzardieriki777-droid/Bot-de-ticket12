import { z } from "zod";
import { SUBCATEGORIES } from "./types";

/**
 * Formato dos arquivos de receitas em data/recipes/*.json (um array de rascunhos).
 * Os valores nutricionais NÃO são digitados: são calculados a partir dos alimentos do catálogo.
 */
export const ingredientDraft = z.object({
  name: z.string().min(2).max(120),
  grams: z.number().positive().max(5000),
  household: z.string().max(60).optional(),
  /** como encontrar o alimento no catálogo: por código de barras (preferível) ou por termos de busca */
  food: z.union([z.object({ barcode: z.string().regex(/^\d{8,14}$/) }), z.object({ search: z.string().min(2).max(100), brand: z.string().max(60).optional() })]),
});

export const recipeDraft = z.object({
  title: z.string().min(3).max(120),
  category: z.enum(["doces", "salgados", "bebidas"]),
  subcategory: z.string().max(60).optional(),
  description: z.string().max(400).optional(),
  prep_minutes: z.number().int().min(0).max(1440).optional(),
  difficulty: z.enum(["facil", "medio", "dificil"]).optional(),
  servings: z.number().int().min(1).max(100),
  ingredients: z.array(ingredientDraft).min(2).max(40),
  steps: z.array(z.string().min(5).max(600)).min(1).max(30),
  tags: z.array(z.string().max(30)).max(12).optional(),
  image_url: z.string().url().optional(),
  image_credit: z.string().max(200).optional(),
  /** autoria/licença da receita (texto do modo de preparo) */
  source_name: z.string().min(2).max(120),
  source_url: z.string().url().optional(),
  license: z.string().max(120).optional(),
}).superRefine((r, ctx) => {
  if (r.subcategory && !SUBCATEGORIES[r.category].includes(r.subcategory)) ctx.addIssue({ code: "custom", path: ["subcategory"], message: `Subcategoria inválida para ${r.category}.` });
});
export type RecipeDraft = z.infer<typeof recipeDraft>;
