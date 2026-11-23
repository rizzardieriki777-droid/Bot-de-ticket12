import type { Metadata } from "next";
import { TrendChart } from "@/components/charts/TrendChart";
import { RangeTabs, parseRange } from "@/components/RangeTabs";
import { WaterLogList } from "@/components/hydration/WaterLogList";
import { WaterQuickAdd } from "@/components/hydration/WaterQuickAdd";
import { Card, PageHeader, SectionTitle, Stat } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/Progress";
import { shortDayLabel, todayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/modules/profile/queries";
import { getDailySeries } from "@/modules/stats/queries";

export const metadata: Metadata = { title: "Hidratação" };

export default async function WaterPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range, [7, 30], 7);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const profile = (await getProfile(supabase, user!.id))!;
  const today = todayIn(profile.timezone);
  const [{ data: logs }, series] = await Promise.all([
    supabase.from("water_logs").select("id,logged_at,amount_ml").eq("user_id", user!.id).eq("logged_on", today).order("logged_at", { ascending: false }),
    getDailySeries(supabase, user!.id, today, range),
  ]);
  const list = (logs ?? []) as { id: string; logged_at: string; amount_ml: number }[];
  const total = list.reduce((a, l) => a + l.amount_ml, 0);
  const goal = profile.water_goal_ml;
  const days = series.filter((s) => s.waterMl != null);
  const avg = days.length ? Math.round(days.reduce((a, s) => a + (s.waterMl ?? 0), 0) / days.length) : null;

  return (
    <>
      <PageHeader title="Hidratação" subtitle="Registre quanto você bebeu. A meta diária é editável em Configurações." />
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <div className="flex items-center gap-6">
            <ProgressRing value={total} max={goal} size={140} label="Progresso da meta de água">
              <div><div className="tnum text-3xl font-black">{Math.round((total / goal) * 100)}%</div></div>
            </ProgressRing>
            <Stat label="Hoje" value={total.toLocaleString("pt-BR")} unit="ml" hint={`Meta: ${goal.toLocaleString("pt-BR")} ml`} />
          </div>
          <div className="mt-6"><WaterQuickAdd /></div>
        </Card>
        <Card className="lg:col-span-3">
          <SectionTitle action={<RangeTabs base="/water" current={range} options={[{ days: 7, label: "7 dias" }, { days: 30, label: "30 dias" }]} />}>Histórico</SectionTitle>
          <TrendChart kind="bar" unit="ml" goal={goal} data={series.map((s) => ({ label: shortDayLabel(s.date), value: s.waterMl }))} />
          {avg != null && <p className="mt-2 text-xs text-muted">Média nos dias com registro: <span className="tnum font-bold text-fg">{avg.toLocaleString("pt-BR")} ml</span></p>}
        </Card>
      </div>
      <Card className="mt-4"><SectionTitle>Registros de hoje</SectionTitle><WaterLogList logs={list} /></Card>
    </>
  );
}
