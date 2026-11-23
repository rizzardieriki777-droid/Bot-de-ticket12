import type { Metadata } from "next";
import Link from "next/link";
import { DiaryMeal } from "@/components/diary/DiaryMeal";
import { FavoriteMeals } from "@/components/diary/FavoriteMeals";
import { Card, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/Progress";
import { getUserContext } from "@/lib/context";
import { addDays } from "@/lib/dates";
import { MEAL_SLOTS } from "@/modules/nutrition/types";
import { consumedMacros, entryMacros, getEntriesForDay } from "@/modules/stats/queries";
import { sumMacros } from "@/modules/nutrition/portions";

export const metadata: Metadata = { title: "Diário alimentar" };

export default async function DiaryPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, today, goals } = await getUserContext();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") && sp.date! <= today ? sp.date! : today;
  const [entries, favRes] = await Promise.all([
    getEntriesForDay(supabase, user.id, date),
    supabase.from("favorite_meals").select("id,name,items").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const eaten = consumedMacros(entries);
  const planned = sumMacros(entries.filter((e) => e.status === "planned").map(entryMacros));
  const favs = ((favRes.data ?? []) as { id: string; name: string; items: { kcal: number }[] }[]).map((f) => ({ id: f.id, name: f.name, kcal: Math.round(f.items.reduce((a, i) => a + Number(i.kcal), 0)) }));
  const remaining = goals ? Math.round(goals.kcal - eaten.kcal) : null;
  const label = new Date(`${date}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <div className="space-y-6">
      <PageHeader title="Diário alimentar" subtitle={label} action={
        <div className="flex gap-2 text-sm font-semibold">
          <Link href={`/diary?date=${addDays(date, -1)}`} className="rounded-full border border-line px-4 py-2">← Anterior</Link>
          {date < today && <Link href={`/diary?date=${addDays(date, 1)}`} className="rounded-full border border-line px-4 py-2">Próximo →</Link>}
        </div>} />
      <Card>
        <div className="grid gap-5 sm:grid-cols-4">
          {([["Calorias", eaten.kcal, goals?.kcal, "kcal"], ["Proteínas", eaten.protein, goals?.protein, "g"], ["Carboidratos", eaten.carbs, goals?.carbs, "g"], ["Gorduras", eaten.fat, goals?.fat, "g"]] as const).map(([l, v, g, u]) => (
            <div key={l}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{l}</p>
              <p className="tnum mt-1 text-2xl font-black">{Math.round(v)}<span className="ml-1 text-xs font-semibold text-muted">{g ? `/ ${g} ${u}` : u}</span></p>
              <ProgressBar value={v} max={g ?? 0} className="mt-2 h-1.5" label={l} />
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted">
          {remaining != null ? (remaining >= 0 ? `Restam ${remaining} kcal da meta` : `${-remaining} kcal acima da meta`) : "Defina metas em Configurações para ver o saldo."}
          {planned.kcal > 0 && ` · Planejado e ainda não consumido: ${Math.round(planned.kcal)} kcal`}
          {goals?.source === "estimated" && " · metas estimadas"}
        </p>
      </Card>
      <div className="grid gap-3 lg:grid-cols-2">{MEAL_SLOTS.map((m) => <DiaryMeal key={m.id} meal={{ ...m, entries: entries.filter((e) => e.meal === m.id) }} />)}</div>
      <Card>
        <SectionTitle>Refeições favoritas</SectionTitle>
        <FavoriteMeals favorites={favs} date={date} />
      </Card>
      <Notice>Valores por alimento vêm do catálogo Zennvy Food; itens marcados “estimativa” foram informados manualmente ou têm dados incompletos na fonte.</Notice>
    </div>
  );
}
