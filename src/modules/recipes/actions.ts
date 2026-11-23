"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function toggleFavorite(recipeId: string, makeFavorite: boolean): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const id = z.string().uuid().parse(recipeId);
  const { error } = makeFavorite
    ? await supabase.from("recipe_favorites").upsert({ user_id: user.id, recipe_id: id })
    : await supabase.from("recipe_favorites").delete().eq("user_id", user.id).eq("recipe_id", id);
  if (error) return { error: "Não foi possível atualizar." };
  revalidatePath("/recipes");
  return {};
}
