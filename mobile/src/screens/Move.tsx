import { useLiveQuery } from "dexie-react-hooks";
import { ChevronRight, History, Medal } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BigMetrics, SplitsTable } from "@/components/move/SummaryView";
import { Button } from "../ds/Button";
import { Card, EmptyState, Eyebrow, PageHeader, SectionHead, SectionTitle, Stat } from "../ds/Card";
import { Bars } from "../ds/charts";
import { RunIcon, TreadmillIcon, WalkIcon } from "../ds/icons";
import { isoToLocalDate } from "../lib/reminders";
import { Field, Input } from "../ds/Form";
import { EstimateBadge, Notice } from "../ds/Notice";
import { addDays, dateRange } from "@/lib/dates";
import { estimateCalories, heartRateCalories, treadmillStats } from "@/modules/activity/calories";
import { formatDuration, formatKm, formatPace } from "@/modules/activity/geo";
import { ageFromBirthDate } from "@/modules/nutrition/energy";
import type { ActivityType } from "@/modules/activity/types";
import { db, localDate, TYPE_ACT } from "../db";
import { currentWeight } from "../lib/data";
import { useProfile } from "../lib/hooks";
import { LiveTracker } from "../components/LiveTracker";
import { RouteMap } from "../components/LazyMap";

const MODES = [
  { type: "run", to: "/move/run", label: "Corrida", desc: "GPS, ritmo, parciais e elevação ao vivo", icon: RunIcon, tone: "var(--zv-lime)" },
  { type: "walk", to: "/move/walk", label: "Caminhada", desc: "Distância, passo e subidas", icon: WalkIcon, tone: "var(--zv-lav)" },
  { type: "treadmill", to: "/move/treadmill", label: "Esteira", desc: "Sem GPS: distância, tempo e inclinação", icon: TreadmillIcon, tone: "var(--zv-pink)" },
] as const;
export const MODE_TONE: Record<ActivityType, string> = { run: "var(--zv-lime)", walk: "var(--zv-lav)", treadmill: "var(--zv-pink)" };
const ICON: Record<ActivityType, typeof RunIcon> = { run: RunIcon, walk: WalkIcon, treadmill: TreadmillIcon };
const DOW = ["D", "S", "T", "Q", "Q", "S", "S"];

async function records(type: ActivityType) {
  const all = (await db.activities.where("type").equals(type).toArray());
  const min = (xs: number[]) => (xs.length ? Math.min(...xs) : null), max = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
  return { longestM: max(all.map((a) => Number(a.distance_m))), bestAvgPace: min(all.filter((a) => Number(a.distance_m) >= 1000 && a.avg_pace_s_per_km != null).map((a) => Number(a.avg_pace_s_per_km))), bestKmPace: min(all.filter((a) => a.best_pace_s_per_km != null).map((a) => Number(a.best_pace_s_per_km))) };
}

function ActIcon({ type, size = 40 }: { type: ActivityType; size?: number }) {
  const I = ICON[type];
  return <span className="grid shrink-0 place-items-center rounded-[12px] text-ink" style={{ width: size, height: size, background: MODE_TONE[type] }}><I className="size-[54%]" strokeWidth={1.9} /></span>;
}

export function MoveHub() {
  const acts = useLiveQuery(() => db.activities.orderBy("started_at").reverse().toArray(), []) ?? [];
  const rr = useLiveQuery(() => records("run"), [acts.length]); const rw = useLiveQuery(() => records("walk"), [acts.length]);
  const today = localDate(); const weekStart = addDays(today, -6);
  const week = acts.filter((a) => isoToLocalDate(a.started_at) >= weekStart);
  const km = week.reduce((s, a) => s + Number(a.distance_m), 0); const secs = week.reduce((s, a) => s + a.duration_s, 0); const kcal = week.reduce((s, a) => s + (a.kcal_estimated ?? 0), 0);
  const days = dateRange(today, 7).map((d) => { const a = acts.filter((x) => isoToLocalDate(x.started_at) === d); return { d, km: a.length ? Math.round(a.reduce((s, x) => s + Number(x.distance_m), 0) / 10) / 100 : null }; });
  const byMonth = acts.reduce<{ key: string; label: string; items: typeof acts }[]>((g, a) => { const dt = new Date(a.started_at); const key = `${dt.getFullYear()}-${dt.getMonth()}`; let grp = g.find((x) => x.key === key); if (!grp) { grp = { key, label: ((t) => t.charAt(0).toUpperCase() + t.slice(1))(dt.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })), items: [] }; g.push(grp); } grp.items.push(a); return g; }, []);
  const recs = ([["Maior corrida", rr?.longestM != null ? formatKm(rr.longestM) : null, "km", "run"], ["Melhor ritmo médio", rr?.bestAvgPace != null ? formatPace(rr.bestAvgPace) : null, "/km", "run"], ["Melhor km", rr?.bestKmPace != null ? formatPace(rr.bestKmPace) : null, "/km", "run"], ["Maior caminhada", rw?.longestM != null ? formatKm(rw.longestM) : null, "km", "walk"]] as const);
  return (
    <div className="zv-stagger space-y-5">
      <PageHeader eyebrow="Zennvy Move" title="Movimento" subtitle="Corrida e caminhada com GPS, esteira por registro." />

      <Card tone="lime">
        <div className="flex items-end justify-between gap-3">
          <div><Eyebrow>Últimos 7 dias</Eyebrow><p className="t-num mt-3 text-[48px]">{formatKm(km)}<span className="t-unit ml-1.5 text-[16px]">km</span></p></div>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2">
          {([["Atividades", String(week.length), ""], ["Tempo", secs ? formatDuration(secs) : "—", ""], ["Calorias", kcal ? `~${Math.round(kcal).toLocaleString("pt-BR")}` : "—", kcal ? "kcal" : ""]] as const).map(([l, v, u]) => (
            <div key={l} className="zv-well px-3 py-2.5"><dt className="text-[11px] font-medium text-muted">{l}</dt><dd className="t-num mt-1 text-[17px]">{v}{u && <span className="t-unit ml-0.5 text-[10px]">{u}</span>}</dd></div>))}
        </dl>
        <div className="mt-4"><Bars data={days.map((x) => ({ label: DOW[new Date(`${x.d}T12:00:00`).getDay()]!, value: x.km, highlight: x.d === today }))} unit="km" decimals={1} height={104} /></div>
      </Card>

      <section>
        <SectionHead title="Começar atividade" />
        <div className="space-y-3">
          {MODES.map((m) => { const mine = acts.filter((a) => a.type === m.type); const last = mine[0]; return (
            <Link key={m.to} to={m.to} className="zv-card zv-press flex items-center gap-4 p-4">
              <span className="grid size-[56px] shrink-0 place-items-center rounded-[16px] text-ink" style={{ background: m.tone }}><m.icon className="size-[30px]" strokeWidth={1.8} /></span>
              <div className="min-w-0 flex-1">
                <p className="t-title text-[18px]">{m.label}</p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{m.desc}</p>
                <p className="mt-1.5 text-[11.5px] font-medium text-faint">{mine.length ? `${mine.length} ${mine.length === 1 ? "sessão" : "sessões"} · última em ${new Date(last!.started_at).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}` : "Nenhuma sessão ainda"}</p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-faint" aria-hidden />
            </Link>); })}
        </div>
      </section>

      <section>
        <SectionHead title="Recordes pessoais" color="var(--zv-lav)" />
        <Card>
          {!rr?.longestM && !rw?.longestM ? <EmptyState compact icon={Medal} title="Ainda sem recordes" description="Seus melhores tempos e distâncias aparecem após a primeira atividade com GPS." /> : (
            <dl className="grid grid-cols-2 gap-2">{recs.map(([k, v, u, t]) => (
              <div key={k} className="zv-well px-3 py-3"><dt className="flex items-center gap-1.5 text-[11px] font-medium text-muted"><span className="zv-blade h-2 w-1" style={{ background: MODE_TONE[t] }} aria-hidden />{k}</dt><dd className="t-num mt-1.5 text-[20px]">{v ?? "—"}{v && <span className="t-unit ml-0.5 text-[10.5px]">{u}</span>}</dd></div>))}
            </dl>)}
        </Card>
      </section>

      <section>
        <SectionHead title="Histórico" />
        {acts.length === 0 ? <Card><EmptyState icon={History} title="Nenhuma atividade salva" description="Suas corridas, caminhadas e treinos de esteira ficam aqui." /></Card> : (
          <div className="space-y-4">{byMonth.map((g) => (
            <div key={g.key}>
              <p className="mb-2 px-1 text-[12px] font-semibold text-muted">{g.label} · <span className="tnum">{formatKm(g.items.reduce((s, a) => s + Number(a.distance_m), 0))} km</span></p>
              <Card className="zv-list p-0">{g.items.map((a) => (
                <Link key={a.id} to={`/move/activity/${a.id}`} className="flex items-center gap-3 px-4 py-3">
                  <ActIcon type={a.type} />
                  <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">{TYPE_ACT[a.type]}{a.source === "manual" && <span className="ml-1.5 text-[11px] font-normal text-faint">manual</span>}</p><p className="text-[12px] text-muted">{new Date(a.started_at).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "")} · {formatDuration(a.duration_s)}</p></div>
                  <div className="text-right"><p className="t-num text-[17px]">{formatKm(Number(a.distance_m))}<span className="t-unit ml-0.5 text-[10px]">km</span></p><p className="tnum text-[11px] text-muted">{formatPace(a.avg_pace_s_per_km != null ? Number(a.avg_pace_s_per_km) : null)} /km</p></div>
                </Link>))}
              </Card>
            </div>))}
          </div>)}
      </section>
    </div>
  );
}

export function Track() {
  const { type } = useParams(); const [w, setW] = useState<number | null | undefined>(undefined);
  const recs = useLiveQuery(() => (type === "run" || type === "walk" ? records(type) : null), [type]);
  useEffect(() => { void currentWeight().then(setW); }, []);
  if (type !== "run" && type !== "walk") return <Notice kind="error">Modalidade inválida.</Notice>;
  if (w === undefined || recs === undefined) return null;
  return <div className="space-y-4"><LiveTracker type={type} weightKg={w} records={{ longestM: recs?.longestM ?? null, bestAvgPace: recs?.bestAvgPace ?? null }} /></div>;
}

export function Treadmill() {
  const nav = useNavigate(); const profile = useProfile();
  const [w, setW] = useState<number | null>(null); useEffect(() => { void currentWeight().then(setW); }, []);
  const [v, setV] = useState({ date: localDate(), time: "07:00", min: "", dist: "", speed: "", incline: "", hr: "" }); const [err, setErr] = useState<string | null>(null);
  const n = (s: string) => { const x = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(x) ? x : null; };
  const min = n(v.min); const dist = n(v.dist) ?? (n(v.speed) && min ? (n(v.speed)! * min) / 60 : null);
  const st = dist && min ? treadmillStats(dist, min) : null; const cal = st && min ? estimateCalories({ type: "treadmill", weightKg: w, distanceM: dist! * 1000, durationS: min * 60, inclinePct: n(v.incline) ?? 0 }) : null;
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    if (!min || min < 1 || min > 1440) return setErr("Duração entre 1 e 1440 minutos."); if (!dist) return setErr("Informe a distância ou a velocidade média.");
    const s = treadmillStats(dist, min)!; if (s.avgSpeedKmh > 30) return setErr("Velocidade média implausível (> 30 km/h).");
    const inc = n(v.incline) ?? 0; if (inc < 0 || inc > 40) return setErr("Inclinação entre 0 e 40 %."); const hr = n(v.hr); if (hr != null && (hr < 40 || hr > 230)) return setErr("Frequência cardíaca entre 40 e 230.");
    const durationS = Math.round(min * 60); const age = profile?.birthDate ? ageFromBirthDate(profile.birthDate) : null;
    const c = estimateCalories({ type: "treadmill", weightKg: w, distanceM: dist * 1000, durationS, inclinePct: inc, avgHeartRate: hr, ageYears: age, sex: profile?.sex });
    const id = await db.activities.add({ type: "treadmill", started_at: new Date(`${v.date}T${v.time || "12:00"}:00`).toISOString(), duration_s: durationS, distance_m: Math.round(dist * 1000), avg_pace_s_per_km: Math.round(s.paceSPerKm * 10) / 10, best_pace_s_per_km: null, avg_speed_kmh: Math.round(s.avgSpeedKmh * 100) / 100, kcal_estimated: c?.grossKcal ?? null, calorie_model: c?.model ?? null, weight_kg_used: w, elevation_gain_m: null, elevation_loss_m: null, min_alt_m: null, max_alt_m: null, elevation_source: "none", incline_pct: inc, avg_heart_rate: hr ? Math.round(hr) : null, splits: null, route: null, gps_quality: null, source: "manual" });
    nav(`/move/activity/${id}`);
  }
  return (
    <div className="space-y-4"><PageHeader back={{ to: "/move", label: "Move" }} eyebrow="Zennvy Move" title={<span className="flex items-center gap-3"><ActIcon type="treadmill" size={38} />Esteira</span>} subtitle="Registre o treino sem GPS." />
      <Card><form className="space-y-4" onSubmit={save}><div className="grid grid-cols-2 gap-3"><Field label="Data" htmlFor="dt"><Input id="dt" type="date" max={localDate()} value={v.date} onChange={set("date")} /></Field><Field label="Hora" htmlFor="tm"><Input id="tm" type="time" value={v.time} onChange={set("time")} /></Field><Field label="Duração (min)" htmlFor="du"><Input id="du" inputMode="decimal" value={v.min} onChange={set("min")} /></Field><Field label="Distância (km)" htmlFor="di" hint="Ou velocidade média."><Input id="di" inputMode="decimal" value={v.dist} onChange={set("dist")} /></Field><Field label="Velocidade (km/h)" htmlFor="sp"><Input id="sp" inputMode="decimal" value={v.speed} onChange={set("speed")} /></Field><Field label="Inclinação (%)" htmlFor="in"><Input id="in" inputMode="decimal" value={v.incline} onChange={set("incline")} /></Field><Field label="FC média (bpm)" htmlFor="hr" hint="Opcional."><Input id="hr" inputMode="numeric" value={v.hr} onChange={set("hr")} /></Field></div>
        {st && <div className="zv-rise grid grid-cols-3 divide-x divide-line rounded-[14px] bg-surface-2 py-3.5 text-center"><div><p className="text-[11px] font-medium text-muted">Ritmo</p><p className="t-num mt-1 text-[19px]">{formatPace(st.paceSPerKm)}</p><p className="text-[10px] text-faint">min/km</p></div><div><p className="text-[11px] font-medium text-muted">Velocidade</p><p className="t-num mt-1 text-[19px]">{st.avgSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</p><p className="text-[10px] text-faint">km/h</p></div><div><p className="text-[11px] font-medium text-muted">Calorias</p><p className="t-num mt-1 text-[19px]">{cal ? `~${cal.grossKcal}` : "—"}</p><EstimateBadge /></div></div>}
        {!w && <Notice>Registre seu peso em Evolução corporal para estimar calorias.</Notice>}{err && <Notice kind="error">{err}</Notice>}<Button type="submit" size="lg" className="w-full">Salvar atividade</Button></form></Card></div>
  );
}

export function ActivityDetail() {
  const { id } = useParams(); const nav = useNavigate(); const a = useLiveQuery(() => db.activities.get(Number(id)), [id]); const profile = useProfile();
  if (a === undefined) return null; if (!a) return <Notice kind="error">Atividade não encontrada.</Notice>;
  const route = (a.route ?? []).map(([lat, lng]) => ({ lat, lng }));
  const hr = a.avg_heart_rate ? heartRateCalories({ avgHeartRate: a.avg_heart_rate, ageYears: profile?.birthDate ? ageFromBirthDate(profile.birthDate) : null, sex: profile?.sex, weightKg: a.weight_kg_used != null ? Number(a.weight_kg_used) : null, durationS: a.duration_s }) : null;
  const q = a.gps_quality;
  return (
    <div className="space-y-4"><PageHeader back={{ to: "/move", label: "Move" }} eyebrow={TYPE_ACT[a.type]} title={<span className="flex items-center gap-3"><ActIcon type={a.type} size={38} /><span className="capitalize">{new Date(a.started_at).toLocaleDateString("pt-BR", { weekday: "long" })}</span></span>} subtitle={new Date(a.started_at).toLocaleString("pt-BR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} />
      <Card tone="lime"><BigMetrics distanceM={Number(a.distance_m)} durationS={a.duration_s} avgPace={a.avg_pace_s_per_km != null ? Number(a.avg_pace_s_per_km) : null} kcal={a.kcal_estimated} elevGain={a.elevation_gain_m != null ? Number(a.elevation_gain_m) : null} elevSource={a.elevation_source ?? undefined} />
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5">{a.type !== "treadmill" && <Stat label="Melhor ritmo (km)" value={formatPace(a.best_pace_s_per_km != null ? Number(a.best_pace_s_per_km) : null)} unit="min/km" />}<Stat label="Velocidade média" value={a.avg_speed_kmh != null ? Number(a.avg_speed_kmh).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} unit="km/h" />{a.type === "treadmill" && <Stat label="Inclinação" value={a.incline_pct ?? 0} unit="%" />}{a.avg_heart_rate && <Stat label="FC média" value={a.avg_heart_rate} unit="bpm" />}{a.min_alt_m != null && <Stat label="Altitude mín./máx." value={`${Math.round(Number(a.min_alt_m))}–${Math.round(Number(a.max_alt_m))}`} unit="m" />}{a.elevation_loss_m != null && <Stat label="Perda de elevação" value={Math.round(Number(a.elevation_loss_m))} unit="m" />}</div></Card>
      {route.length > 1 && <div className="zv-card overflow-hidden p-0"><RouteMap points={route} height={300} showStartEnd /></div>}
      {a.splits && a.splits.length > 0 && <Card><SectionTitle>Parciais por quilômetro</SectionTitle><SplitsTable splits={a.splits} /></Card>}
      <Notice title="Sobre os números">{a.kcal_estimated != null ? <>Calorias: <b>estimativa</b> pela equação do ACSM com {a.weight_kg_used ? `${Number(a.weight_kg_used).toLocaleString("pt-BR")} kg` : "—"} (erro típico ±10–20 %).{hr != null && <> Pela frequência cardíaca (Keytel et al.): ≈ <b>{hr} kcal</b>.</>}</> : "Calorias não estimadas (sem peso)."}{a.elevation_source === "dem" && " Elevação por modelo digital de terreno (~90 m)."}{a.elevation_source === "gps" && " Elevação pela altitude do GPS suavizada; oscilações < 3 m ignoradas."}{q && typeof q.low_accuracy === "number" && q.low_accuracy > 0 && ` Leituras descartadas por baixa precisão: ${q.low_accuracy}.`}</Notice>
      <Button variant="danger" size="sm" onClick={async () => { if (window.confirm("Excluir esta atividade?")) { await db.activities.delete(a.id!); nav("/move"); } }}>Excluir atividade</Button>
    </div>
  );
}
