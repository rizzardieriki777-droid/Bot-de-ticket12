import { useLiveQuery } from "dexie-react-hooks";
import { Footprints, Gauge, PersonStanding } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AccentIcon, PhotoCard } from "../ui";
import { BigMetrics, SplitsTable } from "@/components/move/SummaryView";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, PageHeader, SectionTitle, Stat } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Form";
import { EstimateBadge, Notice } from "@/components/ui/Notice";
import { addDays } from "@/lib/dates";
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
  { to: "/move/run", label: "Corrida", desc: "GPS, ritmo, parciais e elevação ao vivo", img: "run", icon: PersonStanding, tint: "from-emerald-400/50 to-cyan-500/50" },
  { to: "/move/walk", label: "Caminhada", desc: "Distância, passo e subidas", img: "walk", icon: Footprints, tint: "from-sky-400/50 to-indigo-500/50" },
  { to: "/move/treadmill", label: "Esteira", desc: "Sem GPS: distância, tempo e inclinação", img: "treadmill", icon: Gauge, tint: "from-fuchsia-500/50 to-orange-400/50" },
];

async function records(type: ActivityType) {
  const all = (await db.activities.where("type").equals(type).toArray());
  const min = (xs: number[]) => (xs.length ? Math.min(...xs) : null), max = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
  return { longestM: max(all.map((a) => Number(a.distance_m))), bestAvgPace: min(all.filter((a) => Number(a.distance_m) >= 1000 && a.avg_pace_s_per_km != null).map((a) => Number(a.avg_pace_s_per_km))), bestKmPace: min(all.filter((a) => a.best_pace_s_per_km != null).map((a) => Number(a.best_pace_s_per_km))) };
}

export function MoveHub() {
  const acts = useLiveQuery(() => db.activities.orderBy("startedAt").reverse().toArray(), []) ?? [];
  const rr = useLiveQuery(() => records("run"), [acts.length]); const rw = useLiveQuery(() => records("walk"), [acts.length]);
  const weekStart = addDays(localDate(), -6); const week = acts.filter((a) => a.started_at.slice(0, 10) >= weekStart); const km = week.reduce((s, a) => s + Number(a.distance_m), 0);
  return (
    <div className="space-y-4"><PageHeader title="Zennvy Move" subtitle="Escolha a modalidade." />
      <div className="zv-stagger grid gap-3">{MODES.map(({ to, label, desc, img, icon: Icon, tint }) => <Link key={to} to={to}><PhotoCard name={img} tint={tint} className="h-40"><div className="flex items-end justify-between gap-3"><div><span className="text-2xl font-black drop-shadow">{label}</span><p className="text-sm text-white/85">{desc}</p></div><span className="bg-brand grid size-12 shrink-0 place-items-center rounded-2xl"><Icon className="size-6" aria-hidden /></span></div></PhotoCard></Link>)}</div>
      <Card><SectionTitle>Últimos 7 dias</SectionTitle><p className="tnum text-5xl font-black" style={{ color: "var(--c-move)" }}>{formatKm(km)}<span className="ml-1 text-lg text-muted">km</span></p><p className="text-sm text-muted">{week.length} atividade{week.length === 1 ? "" : "s"}</p></Card>
      <Card><SectionTitle>Recordes pessoais</SectionTitle>{!rr?.longestM && !rw?.longestM ? <p className="text-sm text-muted">Aparecem após a primeira atividade salva.</p> : <dl className="grid grid-cols-2 gap-4 text-sm">{([["Maior corrida", rr?.longestM != null ? `${formatKm(rr.longestM)} km` : "—"], ["Melhor ritmo médio (≥ 1 km)", rr?.bestAvgPace != null ? `${formatPace(rr.bestAvgPace)} /km` : "—"], ["Melhor km (corrida)", rr?.bestKmPace != null ? `${formatPace(rr.bestKmPace)} /km` : "—"], ["Maior caminhada", rw?.longestM != null ? `${formatKm(rw.longestM)} km` : "—"]] as const).map(([k, v]) => <div key={k}><dt className="text-[11px] font-bold uppercase leading-tight text-muted">{k}</dt><dd className="tnum mt-1 text-xl font-black">{v}</dd></div>)}</dl>}</Card>
      <Card><SectionTitle>Histórico</SectionTitle>{acts.length === 0 ? <EmptyState title="Nenhuma atividade salva" /> : <ul className="divide-y divide-line">{acts.map((a) => <li key={a.id}><Link to={`/move/activity/${a.id}`} className="flex items-center gap-3 py-3"><AccentIcon icon={a.type === "walk" ? Footprints : a.type === "treadmill" ? Gauge : PersonStanding} color="var(--c-move)" /><div className="flex-1"><p className="font-semibold">{TYPE_ACT[a.type]}</p><p className="text-xs text-muted">{new Date(a.started_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {formatDuration(a.duration_s)}{a.source === "manual" ? " · manual" : ""}</p></div><div className="text-right"><p className="tnum text-lg font-black">{formatKm(Number(a.distance_m))} <span className="text-xs text-muted">km</span></p><p className="tnum text-xs text-muted">{formatPace(a.avg_pace_s_per_km != null ? Number(a.avg_pace_s_per_km) : null)} /km{a.kcal_estimated != null ? ` · ~${a.kcal_estimated} kcal` : ""}</p></div></Link></li>)}</ul>}</Card>
    </div>
  );
}

export function Track() {
  const { type } = useParams(); const [w, setW] = useState<number | null | undefined>(undefined);
  const recs = useLiveQuery(() => (type === "run" || type === "walk" ? records(type) : null), [type]);
  useEffect(() => { void currentWeight().then(setW); }, []);
  if (type !== "run" && type !== "walk") return <Notice kind="error">Modalidade inválida.</Notice>;
  if (w === undefined || recs === undefined) return null;
  return <div className="space-y-4"><Link to="/move" className="text-sm text-muted underline">← Zennvy Move</Link><LiveTracker type={type} weightKg={w} records={{ longestM: recs?.longestM ?? null, bestAvgPace: recs?.bestAvgPace ?? null }} /></div>;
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
    <div className="space-y-4"><Link to="/move" className="text-sm text-muted underline">← Zennvy Move</Link><PageHeader title="Esteira" subtitle="Registre o treino sem GPS." />
      <Card><form className="space-y-4" onSubmit={save}><div className="grid grid-cols-2 gap-3"><Field label="Data" htmlFor="dt"><Input id="dt" type="date" max={localDate()} value={v.date} onChange={set("date")} /></Field><Field label="Hora" htmlFor="tm"><Input id="tm" type="time" value={v.time} onChange={set("time")} /></Field><Field label="Duração (min)" htmlFor="du"><Input id="du" inputMode="decimal" value={v.min} onChange={set("min")} /></Field><Field label="Distância (km)" htmlFor="di" hint="Ou velocidade média."><Input id="di" inputMode="decimal" value={v.dist} onChange={set("dist")} /></Field><Field label="Velocidade (km/h)" htmlFor="sp"><Input id="sp" inputMode="decimal" value={v.speed} onChange={set("speed")} /></Field><Field label="Inclinação (%)" htmlFor="in"><Input id="in" inputMode="decimal" value={v.incline} onChange={set("incline")} /></Field><Field label="FC média (bpm)" htmlFor="hr" hint="Opcional."><Input id="hr" inputMode="numeric" value={v.hr} onChange={set("hr")} /></Field></div>
        {st && <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface-2 p-4 text-center"><div><p className="text-[11px] font-bold uppercase text-muted">Ritmo</p><p className="tnum text-xl font-black">{formatPace(st.paceSPerKm)}</p></div><div><p className="text-[11px] font-bold uppercase text-muted">Velocidade</p><p className="tnum text-xl font-black">{st.avgSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</p></div><div><p className="text-[11px] font-bold uppercase text-muted">Calorias</p><p className="tnum text-xl font-black">{cal ? `~${cal.grossKcal}` : "—"}</p><EstimateBadge /></div></div>}
        {!w && <Notice>Registre seu peso em Evolução corporal para estimar calorias.</Notice>}{err && <Notice kind="error">{err}</Notice>}<Button type="submit" size="lg">Salvar atividade</Button></form></Card></div>
  );
}

export function ActivityDetail() {
  const { id } = useParams(); const nav = useNavigate(); const a = useLiveQuery(() => db.activities.get(Number(id)), [id]); const profile = useProfile();
  if (a === undefined) return null; if (!a) return <Notice kind="error">Atividade não encontrada.</Notice>;
  const route = (a.route ?? []).map(([lat, lng]) => ({ lat, lng }));
  const hr = a.avg_heart_rate ? heartRateCalories({ avgHeartRate: a.avg_heart_rate, ageYears: profile?.birthDate ? ageFromBirthDate(profile.birthDate) : null, sex: profile?.sex, weightKg: a.weight_kg_used != null ? Number(a.weight_kg_used) : null, durationS: a.duration_s }) : null;
  const q = a.gps_quality;
  return (
    <div className="space-y-4"><Link to="/move" className="text-sm text-muted underline">← Zennvy Move</Link>
      <header><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{TYPE_ACT[a.type]}</p><h1 className="text-2xl font-black">{new Date(a.started_at).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" })}</h1></header>
      <Card><BigMetrics distanceM={Number(a.distance_m)} durationS={a.duration_s} avgPace={a.avg_pace_s_per_km != null ? Number(a.avg_pace_s_per_km) : null} kcal={a.kcal_estimated} elevGain={a.elevation_gain_m != null ? Number(a.elevation_gain_m) : null} elevSource={a.elevation_source ?? undefined} />
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5">{a.type !== "treadmill" && <Stat label="Melhor ritmo (km)" value={formatPace(a.best_pace_s_per_km != null ? Number(a.best_pace_s_per_km) : null)} unit="min/km" />}<Stat label="Velocidade média" value={a.avg_speed_kmh != null ? Number(a.avg_speed_kmh).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} unit="km/h" />{a.type === "treadmill" && <Stat label="Inclinação" value={a.incline_pct ?? 0} unit="%" />}{a.avg_heart_rate && <Stat label="FC média" value={a.avg_heart_rate} unit="bpm" />}{a.min_alt_m != null && <Stat label="Altitude mín./máx." value={`${Math.round(Number(a.min_alt_m))}–${Math.round(Number(a.max_alt_m))}`} unit="m" />}{a.elevation_loss_m != null && <Stat label="Perda de elevação" value={Math.round(Number(a.elevation_loss_m))} unit="m" />}</div></Card>
      {route.length > 1 && <RouteMap points={route} height={320} showStartEnd />}
      {a.splits && a.splits.length > 0 && <Card><SectionTitle>Parciais por quilômetro</SectionTitle><SplitsTable splits={a.splits} /></Card>}
      <Notice title="Sobre os números">{a.kcal_estimated != null ? <>Calorias: <b>estimativa</b> pela equação do ACSM com {a.weight_kg_used ? `${Number(a.weight_kg_used).toLocaleString("pt-BR")} kg` : "—"} (erro típico ±10–20 %).{hr != null && <> Pela frequência cardíaca (Keytel et al.): ≈ <b>{hr} kcal</b>.</>}</> : "Calorias não estimadas (sem peso)."}{a.elevation_source === "dem" && " Elevação por modelo digital de terreno (~90 m)."}{a.elevation_source === "gps" && " Elevação pela altitude do GPS suavizada; oscilações < 3 m ignoradas."}{q && typeof q.low_accuracy === "number" && q.low_accuracy > 0 && ` Leituras descartadas por baixa precisão: ${q.low_accuracy}.`}</Notice>
      <Button variant="danger" size="sm" onClick={async () => { if (window.confirm("Excluir esta atividade?")) { await db.activities.delete(a.id!); nav("/move"); } }}>Excluir atividade</Button>
    </div>
  );
}
