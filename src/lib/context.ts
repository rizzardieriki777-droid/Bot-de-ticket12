import { createClient } from "@/lib/supabase/server";
import { todayIn } from "@/lib/dates";
import { getProfile } from "@/modules/profile/queries";
import { goalsFromProfile } from "@/modules/profile/types";
import { consumedMacros, getEntriesForDay } from "@/modules/stats/queries";

/** Contexto do usuário logado para páginas do app (já validado pelo layout). */
export async function getUserContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const profile = (await getProfile(supabase, user!.id))!;
  const today = todayIn(profile.timezone);
  return { supabase, user: user!, profile, today, goals: goalsFromProfile(profile) };
}

export async function getTodayConsumed(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, today: string) {
  return consumedMacros(await getEntriesForDay(supabase, userId, today));
}
