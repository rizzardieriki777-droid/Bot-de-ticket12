"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayIn } from "@/lib/dates";

export async function addWater(amountMl: number): Promise<{ error?: string }> {
  const amount = z.number().int().min(1).max(5000).safeParse(amountMl);
  if (!amount.success) return { error: "Quantidade inválida (1 a 5000 ml)." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const { data: prof } = await supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle();
  const { error } = await supabase.from("water_logs").insert({ user_id: user.id, amount_ml: amount.data, logged_on: todayIn(prof?.timezone ?? undefined) });
  if (error) return { error: "Não foi possível registrar." };
  revalidatePath("/dashboard"); revalidatePath("/water");
  return {};
}

export async function removeWater(id: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("water_logs").delete().eq("id", z.string().uuid().parse(id));
  if (error) return { error: "Não foi possível remover." };
  revalidatePath("/dashboard"); revalidatePath("/water");
  return {};
}
