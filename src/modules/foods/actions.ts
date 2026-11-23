"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { optNum, reqNum } from "@/lib/form";
import { normalizeBarcode, isValidGtin } from "./gtin";
import { mapOffProduct, OFF_FIELDS, type OffProduct } from "./off-mapper";
import { getFoodByBarcode } from "./queries";
import { validateFood } from "./quality";

export interface FoodFormState { ok?: boolean; error?: string; id?: string }

/**
 * Busca por código de barras: catálogo local → Open Food Facts (sob demanda, validado e guardado no catálogo).
 * Retorna o id do alimento ou uma mensagem honesta.
 */
export async function lookupBarcode(raw: string): Promise<{ id?: string; error?: string }> {
  const code = normalizeBarcode(raw);
  if (!code) return { error: "Código de barras inválido. Use 8, 12, 13 ou 14 dígitos." };
  if (!isValidGtin(code)) return { error: "Dígito verificador inválido — confira os números." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const local = await getFoodByBarcode(supabase, code);
  if (local) return { id: local.id };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: "Produto não está no catálogo. Cadastre manualmente." };
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`, {
      headers: { "User-Agent": "ZennvyApp/0.1 (barcode lookup)" }, signal: AbortSignal.timeout(8000), cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { status?: number; product?: OffProduct };
      if (json.status === 1 && json.product) {
        const mapped = mapOffProduct({ ...json.product, code });
        if (mapped.ok) {
          const admin = createAdminClient();
          const { data, error } = await admin.from("foods").upsert(mapped.food, { onConflict: "source,source_ref" }).select("id").single();
          if (!error && data) return { id: data.id as string };
        } else {
          return { error: "Produto encontrado, mas os dados nutricionais da fonte estão incompletos ou inconsistentes. Cadastre manualmente a partir da embalagem." };
        }
      }
    }
  } catch { /* cai para a mensagem padrão */ }
  return { error: "Produto não encontrado. Você pode cadastrá-lo a partir da embalagem." };
}

const foodSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(300),
  brand: z.string().trim().max(120).optional(),
  barcode: z.string().trim().optional(),
  per_unit: z.enum(["g", "ml"]),
  serving_size_g: optNum(1, 2000, "Porção entre 1 e 2000."),
  serving_description: z.string().trim().max(80).optional(),
  kcal_100g: reqNum(0, 950, "Calorias por 100 entre 0 e 950."),
  protein_100g: reqNum(0, 100, "Proteínas entre 0 e 100."),
  carbs_100g: reqNum(0, 100, "Carboidratos entre 0 e 100."),
  fat_100g: reqNum(0, 100, "Gorduras entre 0 e 100."),
  sugars_100g: optNum(0, 100, "Açúcares inválidos."),
  saturated_fat_100g: optNum(0, 100, "Gordura saturada inválida."),
  fiber_100g: optNum(0, 100, "Fibras inválidas."),
  sodium_mg_100g: optNum(0, 40000, "Sódio inválido (mg)."),
  ingredients_text: z.string().trim().max(2000).optional(),
});

/** Cadastro manual: sempre privado do usuário, rotulado "informado por usuário". */
export async function createCustomFood(_: FoodFormState, form: FormData): Promise<FoodFormState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const p = foodSchema.safeParse(Object.fromEntries(form.entries()));
  if (!p.success) return { error: p.error.issues[0]?.message };
  const d = p.data;
  let barcode: string | null = null;
  if (d.barcode) { barcode = normalizeBarcode(d.barcode); if (!barcode || !isValidGtin(barcode)) return { error: "Código de barras inválido." }; }
  const row = {
    name: d.name, brand: d.brand || null, barcode, category: null, image_url: null, ingredients_text: d.ingredients_text || null,
    serving_size_g: d.serving_size_g ?? null, serving_description: d.serving_description || null, per_unit: d.per_unit,
    kcal_100g: d.kcal_100g, protein_100g: d.protein_100g, carbs_100g: d.carbs_100g, fat_100g: d.fat_100g,
    sugars_100g: d.sugars_100g ?? null, saturated_fat_100g: d.saturated_fat_100g ?? null, fiber_100g: d.fiber_100g ?? null, sodium_mg_100g: d.sodium_mg_100g ?? null,
    source: "user", source_ref: null, source_url: null, license: null, confidence: "user_submitted", countries: [], visibility: "private", created_by: user.id, source_updated_at: null,
  } as const;
  const reason = validateFood(row);
  if (reason) {
    const msg: Record<string, string> = {
      macros_exceed_100g: "Proteína + carboidrato + gordura passam de 100 g por 100 g. Confira a tabela.",
      sugars_exceed_carbs: "Açúcares não podem exceder os carboidratos.", fiber_exceeds_carbs: "Fibras não podem exceder os carboidratos.",
      satfat_exceeds_fat: "Gordura saturada não pode exceder a gordura total.",
      energy_inconsistent: "As calorias não batem com os macronutrientes (4/4/9 kcal/g). Confira os números da embalagem.",
    };
    return { error: msg[reason] ?? "Dados nutricionais inconsistentes." };
  }
  const { data, error } = await supabase.from("foods").insert(row).select("id").single();
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/food");
  redirect(`/food/${data.id}`);
}

export async function reportFoodCorrection(foodId: string, proposed: string, reason: string): Promise<FoodFormState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const text = z.string().trim().min(3, "Descreva a correção.").max(1000).safeParse(proposed);
  if (!text.success) return { error: text.error.issues[0]?.message };
  const { error } = await supabase.from("food_corrections").insert({
    food_id: z.string().uuid().parse(foodId), user_id: user.id, proposed: { text: text.data }, reason: reason.trim().slice(0, 500) || null,
  });
  if (error) return { error: "Não foi possível enviar." };
  return { ok: true };
}
