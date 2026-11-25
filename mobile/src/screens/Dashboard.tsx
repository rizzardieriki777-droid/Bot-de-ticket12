import { useLiveQuery } from "dexie-react-hooks";
import { Apple, Bell, BookOpen, ChevronRight, Coffee, Cookie, Moon, Pencil, Plus, ScanBarcode, Soup, Sparkles, UtensilsCrossed } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ZennvyMark } from "@/components/brand/ZennvyMark";
import { CountUp } from "@/components/ui/CountUp";
import { addDays, dateRange } from "@/lib/dates";
import { formatDuration, formatKm } from "@/modules/activity/geo";
import { MEAL_SLOTS } from "@/modules/nutrition/types";
import { Button } from "../ds/Button";
import { Card, Eyebrow, SectionHead, TextLink } from "../ds/Card";
import { Field, Input } from "../ds/Form";
import { Notice } from "../ds/Notice";
import { BladeMeter, Gauge, MacroLine } from "../ds/Progress";
import { Bars, Spark } from "../ds/charts";
import { RunIcon, TreadmillIcon, WalkIcon } from "../ds/icons";
import { db, localDate, TYPE_ACT } from "../db";
import { consumed } from "../lib/data";
import { useEntries, useProfile, useWaterTotal } from "../lib/hooks";
import { isoToLocalDate, useReminders } from "../lib/reminders";
import { Sheet } from "../components/Sheet";
import { IconTile, RoundBtn, Segmented } from "../ui";

const DOW = ["S", "T", "Q", "Q", "S", "S", "D"];
const DOW_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
/** Semana (segunda → domingo) que contém `iso`. */
function weekOf(iso: string): string[] {
  const d = new Date(`${iso}T12:00:00`); const back = (d.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(iso, i - back));
}
const kg = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const L = (ml: number) => (ml / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const MEAL_ICON = { breakfast: Coffee, morning_snack: Apple, lunch: UtensilsCrossed, afternoon_snack: Cookie, dinner: Soup, supper: Moon } as const;
export const ACT_ICON = { run: RunIcon, walk: WalkIcon, treadmill: TreadmillIcon } as const;
const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };

export function Dashboard() {
  const profile = useProfile();
  const reminders = useReminders();
  const today = localDate();
  const [date, setDate] = useState(today);
  const [bell, setBell] = useState(false); const [weightSheet, setWeightSheet] = useState(false);
  const [wInput, setWInput] = useState(""); const [wErr, setWErr] = useState<string | null>(null);
  const [weekView, setWeekView] = useState<"kcal" | "km">("kcal");
  const entries = useEntries(date) ?? [];
  const water = useWaterTotal(date) ?? 0;
  const week = useMemo(() => weekOf(today), [today]);
  const measures = useLiveQuery(() => db.measurements.orderBy("date").toArray(), []) ?? [];
  const recentActs = useLiveQuery(() => db.activities.orderBy("started_at").reverse().limit(60).toArray(), []) ?? [];
  const loggedDays = useLiveQuery(async () => new Set((await db.entries.where("date").between(week[0]!, week[6]!, true, true).toArray()).map((e) => e.date)), [week[0]]) ?? new Set<string>();
  const series = useLiveQuery(async () => {
    const days = dateRange(today, 7);
    const es = await db.entries.where("date").aboveOrEqual(days[0]!).toArray();
    return days.map((d) => { const e = es.filter((x) => x.date === d && x.status === "consumed"); return { d, kcal: e.length ? Math.round(e.reduce((s, x) => s + x.kcal, 0)) : null }; });
  }, [today]) ?? [];
  if (!profile) return null;

  const goals = profile.goals; const eaten = consumed(entries);
  const dayActs = recentActs.filter((a) => isoToLocalDate(a.started_at) === date);
  const burned = Math.round(dayActs.reduce((s, a) => s + (a.kcal_estimated ?? 0), 0));
  const remaining = goals ? Math.round(goals.kcal - eaten.kcal) : null;
  const withW = measures.filter((m) => m.weightKg != null);
  const weight = [...withW].reverse().find((m) => m.date <= date)?.weightKg ?? profile.startWeightKg;
  const start = profile.startWeightKg, goalW = profile.goalWeightKg; const delta = Math.round((weight - start) * 10) / 10;
  const towardGoal = goalW == null ? delta <= 0 : Math.abs(weight - goalW) <= Math.abs(start - goalW);
  const toGoal = goalW != null ? Math.round(Math.abs(weight - goalW) * 10) / 10 : null;
  const first = profile.name.split(" ")[0];
  const isToday = date === today;
  const waterGoal = profile.waterGoalMl;
  const kmSeries = dateRange(today, 7).map((d) => { const a = recentActs.filter((x) => isoToLocalDate(x.started_at) === d); return { d, km: a.length ? Math.round(a.reduce((s, x) => s + Number(x.distance_m), 0) / 10) / 100 : null }; });
  const weekKm = kmSeries.reduce((s, x) => s + (x.km ?? 0), 0);
  const weekActs = recentActs.filter((a) => isoToLocalDate(a.started_at) >= addDays(today, -6)).length;
  const dayLabel = (d: string) => DOW_SHORT[(new Date(`${d}T12:00:00`).getDay() + 6) % 7]!;

  const summary = isToday
    ? [remaining != null && (remaining >= 0 ? `restam ${remaining.toLocaleString("pt-BR")} kcal` : `${(-remaining).toLocaleString("pt-BR")} kcal acima da meta`), water < waterGoal ? `faltam ${L(waterGoal - water)} L de água` : "meta de água batida"].filter(Boolean).join(" · ")
    : new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  async function saveWeight() {
    const n = Number(wInput.replace(",", ".")); if (!(n >= 25 && n <= 400)) return setWErr("Peso entre 25 e 400 kg.");
    await db.measurements.add({ date: today, weightKg: n }); setWInput(""); setWErr(null); setWeightSheet(false); setDate(today);
  }

  return (
    <div className="zv-stagger space-y-5">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ZennvyMark style={{ height: 22, width: 33 }} aria-hidden title="" />
          <span className="t-eyebrow">{new Date(`${today}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "")}</span>
        </div>
        <div className="flex items-center gap-2">
          <RoundBtn label={`Notificações${reminders.length ? ` (${reminders.length})` : ""}`} onClick={() => setBell(true)}><Bell className="size-[18px]" strokeWidth={1.75} aria-hidden />{reminders.length > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-lime ring-2 ring-[var(--zv-surface)]" aria-hidden />}</RoundBtn>
          <Link to="/settings" aria-label="Abrir perfil" className="zv-press grid size-10 place-items-center rounded-[12px] bg-lav text-[15px] font-bold text-ink">{profile.name.trim().charAt(0).toUpperCase()}</Link>
        </div>
      </header>

      <div>
        <h1 className="t-display text-[30px]">{greeting()}, {first}</h1>
        <p className="mt-1.5 text-[14px] text-muted">{summary.charAt(0).toUpperCase() + summary.slice(1)}</p>
      </div>

      <div role="tablist" aria-label="Dias da semana" className="grid grid-cols-7 gap-1">
        {week.map((d, i) => { const sel = d === date; const future = d > today; const isT = d === today; return (
          <button key={d} role="tab" aria-selected={sel} aria-label={new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric" })} disabled={future} onClick={() => setDate(d)}
            className={`zv-press flex flex-col items-center gap-1 rounded-[12px] py-2 disabled:opacity-30 ${sel ? "bg-fg text-bg" : "hover:bg-surface"}`}>
            <span className={`text-[10.5px] font-semibold ${sel ? "opacity-60" : isT ? "text-accent" : "text-faint"}`}>{DOW[i]}</span>
            <span className="t-num text-[16px]">{Number(d.slice(8))}</span>
            <span aria-hidden className={`size-1 rounded-full ${loggedDays.has(d) ? (sel ? "bg-bg/60" : "bg-lime") : "bg-transparent"}`} />
          </button>); })}
      </div>

      <div className="grid gap-5 md:grid-cols-[1.35fr_1fr] md:items-start">
      {/* ── energia do dia ── */}
      <Card tone="lime" className="pt-4">
        <div className="flex items-center justify-between">
          <Eyebrow>{isToday ? "Energia de hoje" : `Energia · ${dayLabel(date)}`}</Eyebrow>
          <TextLink to={`/diary?date=${date}`}>Diário</TextLink>
        </div>
        <div className="mt-1 flex justify-center">
          <Gauge value={eaten.kcal} max={goals?.kcal ?? 0} size={200} label={goals ? `${Math.round(eaten.kcal)} de ${goals.kcal} kcal` : `${Math.round(eaten.kcal)} kcal`}>
            <div className="-mt-1">
              {remaining != null ? <>
                <p className="t-eyebrow !tracking-[.12em]">{remaining >= 0 ? "Restantes" : "Acima da meta"}</p>
                <p className={`t-num mt-1.5 text-[44px] ${remaining < 0 ? "text-food" : ""}`}><CountUp value={Math.abs(remaining)} /></p>
                <p className="mt-1 text-[12px] text-muted">de {goals!.kcal.toLocaleString("pt-BR")} kcal</p>
              </> : <>
                <p className="t-eyebrow">Ingeridas</p>
                <p className="t-num mt-1.5 text-[44px]"><CountUp value={Math.round(eaten.kcal)} /></p>
                <Link to="/settings" className="mt-1 block text-[12px] font-semibold text-accent">Definir meta</Link>
              </>}
            </div>
          </Gauge>
        </div>
        <dl className="-mt-3 grid grid-cols-3 text-center">
          {([["Ingeridas", Math.round(eaten.kcal)], ["Atividade", burned], ["Meta", goals?.kcal ?? null]] as const).map(([l, v], i) => (
            <div key={l} className={i === 1 ? "border-x border-line" : ""}><dt className="text-[11px] font-medium text-muted">{l}</dt><dd className="t-num mt-1 text-[18px]">{v == null ? "—" : v.toLocaleString("pt-BR")}<span className="t-unit ml-0.5 text-[10px]">kcal</span></dd></div>
          ))}
        </dl>
        <div className="zv-hair my-4" />
        <div className="space-y-3">
          <MacroLine label="Proteínas" grams={eaten.protein} goal={goals?.protein} color="var(--d-body)" />
          <MacroLine label="Carboidratos" grams={eaten.carbs} goal={goals?.carbs} color="var(--d-energy)" />
          <MacroLine label="Gorduras" grams={eaten.fat} goal={goals?.fat} color="var(--d-food)" />
        </div>
        {goals?.source === "estimated" && <p className="mt-3 text-[11px] text-faint">Metas estimadas (Mifflin‑St Jeor). Com nutricionista, ajuste em Perfil.</p>}
      </Card>

      {/* ── água e peso ── */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
        <Card className="flex flex-col p-4">
          <div className="flex items-center justify-between"><Eyebrow color="var(--d-water)">Água</Eyebrow>
            {isToday && <button aria-label="Adicionar 250 ml de água" onClick={() => db.water.add({ date: localDate(), ts: Date.now(), ml: 250 })} className="zv-press -mr-1 -mt-1 grid size-8 place-items-center rounded-[10px] bg-surface-2 text-fg"><Plus className="size-4" strokeWidth={2} aria-hidden /></button>}
          </div>
          <Link to="/water" className="mt-3 flex flex-1 flex-col">
            <p className="t-num text-[30px]"><CountUp value={water / 1000} decimals={1} /><span className="t-unit ml-1 text-[12px]">/ {L(waterGoal)} L</span></p>
            <div className="mt-auto pt-4"><BladeMeter value={water} max={waterGoal} n={8} className="h-2.5" label="Meta de água" /></div>
            <p className="mt-2 text-[11px] text-muted">{water >= waterGoal ? "Meta batida" : `${Math.round((water / waterGoal) * 100)}% da meta`}</p>
          </Link>
        </Card>
        <Card className="flex flex-col p-4">
          <div className="flex items-center justify-between"><Eyebrow color="var(--d-body)">Peso</Eyebrow>
            <button aria-label="Registrar peso" onClick={() => setWeightSheet(true)} className="zv-press -mr-1 -mt-1 grid size-8 place-items-center rounded-[10px] bg-surface-2 text-fg"><Pencil className="size-3.5" strokeWidth={2} aria-hidden /></button>
          </div>
          <Link to="/body" className="mt-3 flex flex-1 flex-col">
            <p className="t-num text-[30px]"><CountUp value={weight} decimals={1} /><span className="t-unit ml-1 text-[12px]">kg</span></p>
            <div className="mt-auto flex items-end justify-between gap-2 pt-3">
              <span className={`tnum whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${delta === 0 ? "bg-surface-2 text-muted" : towardGoal ? "bg-[color-mix(in_srgb,var(--zv-ok)_16%,transparent)] text-ok" : "bg-[color-mix(in_srgb,var(--zv-warn)_16%,transparent)] text-warn"}`}>{delta > 0 ? "+" : ""}{kg(delta)} kg</span>
              <Spark values={withW.slice(-10).map((m) => m.weightKg!)} width={52} />
            </div>
            <p className="mt-2 text-[11px] text-muted">{toGoal != null ? (toGoal === 0 ? "Na meta" : `${kg(toGoal)} kg até a meta`) : "desde o início"}</p>
          </Link>
        </Card>
      </div>

      </div>

      {/* ── ferramentas ── */}
      <nav aria-label="Ferramentas" className="grid grid-cols-4 gap-2">
        {([["/diary", "Diário", BookOpen, "dark"], ["/recipes", "Receitas", UtensilsCrossed, "dark"], ["/food", "Alimentos", ScanBarcode, "dark"], ["/ai", "Zennvy AI", Sparkles, "lav"]] as const).map(([to, l, I, tone]) => (
          <Link key={to} to={to} className="zv-press flex flex-col items-center gap-2 rounded-[16px] py-2.5 text-center hover:bg-surface">
            <IconTile icon={I} tone={tone} size={46} /><span className="text-[11.5px] font-medium leading-tight text-muted">{l}</span>
          </Link>
        ))}
      </nav>

      {/* ── alimentação ── */}
      <section>
        <SectionHead title={isToday ? "Refeições de hoje" : "Refeições do dia"} color="var(--d-food)" action={<TextLink to={`/diary?date=${date}`}>Ver diário</TextLink>} />
        <Card className="zv-list p-0">
          {MEAL_SLOTS.map((m) => { const es = entries.filter((e) => e.meal === m.id); const k = Math.round(es.filter((e) => e.status === "consumed").reduce((a, e) => a + e.kcal, 0)); const I = MEAL_ICON[m.id]; return (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${es.length ? "bg-pink text-ink" : "bg-surface-2 text-muted"}`}><I className="size-[17px]" strokeWidth={1.75} aria-hidden /></span>
              <Link to={`/diary?date=${date}`} className="min-w-0 flex-1"><p className="truncate text-[14px] font-medium">{m.label}</p><p className="truncate text-[12px] text-muted">{es.length ? es.map((e) => e.name.split(" — ")[0]).join(", ") : "Nada registrado"}</p></Link>
              {es.length > 0 && <span className="tnum text-[13px] font-semibold">{k.toLocaleString("pt-BR")}<span className="ml-0.5 text-[10px] font-medium text-muted">kcal</span></span>}
              {isToday && <Link to={`/diary/add?meal=${m.id}`} aria-label={`Adicionar a ${m.label}`} className="zv-press grid size-8 shrink-0 place-items-center rounded-[10px] border border-line-strong text-muted hover:text-fg"><Plus className="size-4" strokeWidth={2} aria-hidden /></Link>}
            </div>); })}
        </Card>
      </section>

      <div className="grid gap-5 md:grid-cols-2 md:items-start">
      {/* ── movimento ── */}
      <section>
        <SectionHead title="Movimento" action={<TextLink to="/move">Zennvy Move</TextLink>} />
        <Card>
          <div className="flex items-end justify-between gap-3">
            <div><p className="text-[12px] text-muted">Últimos 7 dias</p><p className="t-num mt-1.5 text-[34px]">{formatKm(weekKm * 1000)}<span className="t-unit ml-1 text-[13px]">km</span></p></div>
            <p className="pb-1 text-right text-[12px] text-muted"><b className="t-num text-[15px] text-fg">{weekActs}</b> {weekActs === 1 ? "atividade" : "atividades"}</p>
          </div>
          {recentActs.length === 0 ? (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] bg-surface-2 p-3.5"><p className="text-[13px] text-muted">Nenhuma atividade registrada ainda.</p><Link to="/move" className="zv-press shrink-0 rounded-[10px] bg-lime px-3 py-2 text-[12px] font-semibold text-ink">Começar</Link></div>
          ) : (<>
            <div className="mt-4"><Bars data={kmSeries.map((s) => ({ label: dayLabel(s.d).charAt(0), value: s.km, highlight: s.d === today }))} unit="km" decimals={1} height={96} color="var(--d-energy)" /></div>
            <ul className="zv-list mt-3">
              {recentActs.slice(0, 2).map((a) => { const I = ACT_ICON[a.type]; return (
                <li key={a.id}><Link to={`/move/activity/${a.id}`} className="flex items-center gap-3 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-surface-2"><I className="size-5" /></span>
                  <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">{TYPE_ACT[a.type]}</p><p className="text-[12px] text-muted">{new Date(a.started_at).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })} · {formatDuration(a.duration_s)}</p></div>
                  <p className="t-num text-[17px]">{formatKm(Number(a.distance_m))}<span className="t-unit ml-0.5 text-[10px]">km</span></p>
                  <ChevronRight className="size-4 text-faint" aria-hidden />
                </Link></li>); })}
            </ul>
          </>)}
        </Card>
      </section>

      {/* ── semana ── */}
      <section>
        <SectionHead title="Semana" color="var(--zv-pink)" action={<Segmented value={weekView} onChange={setWeekView} className="!p-0.5 [&>button]:!px-2.5 [&>button]:!py-1 [&>button]:!text-[11.5px]" options={[{ value: "kcal", label: "Calorias" }, { value: "km", label: "Distância" }]} />} />
        <Card>
          {weekView === "kcal"
            ? <Bars data={series.map((s) => ({ label: dayLabel(s.d), value: s.kcal, highlight: s.d === today }))} unit="kcal" goal={goals?.kcal} height={140} color="var(--d-food)" />
            : <Bars data={kmSeries.map((s) => ({ label: dayLabel(s.d), value: s.km, highlight: s.d === today }))} unit="km" decimals={1} height={140} color="var(--d-energy)" />}
        </Card>
      </section>

      </div>

      <Sheet open={bell} onClose={() => setBell(false)} title="Notificações">
        {reminders.length === 0 ? <p className="text-[14px] text-muted">Tudo em dia. Quando houver algo pendente (água, refeições, peso), aparece aqui.</p>
          : <ul className="space-y-2">{reminders.map((r) => <li key={r.id}><Link to={r.to} onClick={() => setBell(false)} className="zv-press flex items-center gap-3 rounded-[14px] bg-surface-2 px-4 py-3 text-[14px]"><span className="zv-blade h-3 w-1.5 shrink-0 bg-lime" aria-hidden /><span className="flex-1">{r.text}</span><ChevronRight className="size-4 text-faint" aria-hidden /></Link></li>)}</ul>}
      </Sheet>
      <Sheet open={weightSheet} onClose={() => setWeightSheet(false)} title="Registrar peso">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void saveWeight(); }}>
          <Field label="Peso de hoje (kg)" htmlFor="dw" hint="Atualiza seu progresso e a evolução corporal."><Input id="dw" autoFocus inputMode="decimal" value={wInput} onChange={(e) => setWInput(e.target.value)} placeholder={kg(weight)} /></Field>
          {wErr && <Notice kind="error">{wErr}</Notice>}<Button type="submit" size="lg" className="w-full">Salvar</Button>
        </form>
      </Sheet>
    </div>
  );
}
