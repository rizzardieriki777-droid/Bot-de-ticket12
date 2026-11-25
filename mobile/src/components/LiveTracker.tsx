"use client";

import { ChevronDown, ChevronLeft, EllipsisVertical, Gauge, Layers, Medal, Mountain, Navigation, Pause, Play, Square, TriangleAlert, History, Trash2, MapPin } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { RouteMap } from "./LazyMap";
import { BigMetrics, CalorieNote, MiniStats, SplitsTable } from "@/components/move/SummaryView";
import { Sheet } from "./Sheet";
import { RoundBtn } from "../ui";
import { RunIcon, TreadmillIcon, WalkIcon } from "../ds/icons";
import { saveGpsActivity } from "../lib/activity";
import { fetchDemElevations } from "@/modules/activity/dem";
import { estimateCalories } from "@/modules/activity/calories";
import { formatKm, formatPace } from "@/modules/activity/geo";
import { summarize, type ActivitySummary } from "@/modules/activity/summary";
import { ActivityTracker, type SerializedTracker } from "@/modules/activity/tracker";
import type { GpsQuality, LiveSnapshot } from "@/modules/activity/types";
import { Button } from "../ds/Button";
import { Card, SectionTitle } from "../ds/Card";
import { Notice } from "../ds/Notice";

const DRAFT_KEY = "zv.activity.draft.v1";
type Phase = "idle" | "locating" | "running" | "paused" | "summary" | "saving";
export interface Records { longestM: number | null; bestAvgPace: number | null }

const QUALITY: Record<GpsQuality, { label: string; dot: string }> = {
  searching: { label: "Buscando GPS…", dot: "bg-muted" },
  good: { label: "GPS ativo", dot: "bg-ok" },
  fair: { label: "GPS razoável", dot: "bg-warn" },
  poor: { label: "GPS fraco", dot: "bg-danger" },
  lost: { label: "Sinal perdido", dot: "bg-danger" },
};

export function LiveTracker({ type, weightKg, records }: { type: "run" | "walk"; weightKg: number | null; records: Records }) {
  const navigate = useNavigate();
  const label = type === "run" ? "Corrida" : "Caminhada";
    const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [snap, setSnap] = useState<LiveSnapshot | null>(null);
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [draft, setDraft] = useState<{ km: number; at: number } | null>(null);
  const [demNote, setDemNote] = useState<string | null>(null);
  const [mapPoints, setMapPoints] = useState<{ lat: number; lng: number }[]>([]);
  const [follow, setFollow] = useState(true);
  const [modeMenu, setModeMenu] = useState(false);
  const [opts, setOpts] = useState(false);
  const [mapLight, setMapLight] = useState(() => { try { return localStorage.getItem("zv.maplight") === "1"; } catch { return false; } });

  const tracker = useRef(new ActivityTracker({ type }));
  const watchId = useRef<number | null>(null);
  const startedAt = useRef<number>(0);
  const wake = useRef<WakeLockSentinel | null>(null);
  const phaseRef = useRef<Phase>("idle");
  const setPhaseBoth = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  const refreshSnap = useCallback(() => {
    setSnap(tracker.current.snapshot(Date.now()));
    setMapPoints(tracker.current.getPoints().map((p) => ({ lat: p.lat, lng: p.lng })));
  }, []);

  // recupera atividade interrompida (aba fechada, bateria, etc.)
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (!raw) return;
        const d = JSON.parse(raw) as { tracker: SerializedTracker; startedAt: number; savedAt: number };
        if (d.tracker.type === type && Date.now() - d.savedAt < 12 * 3600_000 && d.tracker.points.length > 1) setDraft({ km: d.tracker.points[d.tracker.points.length - 1]!.d, at: d.savedAt });
      } catch { /* ignore */ }
    }, 0);
    return () => clearTimeout(id);
  }, [type]);

  const acquireWake = useCallback(async () => {
    try { if ("wakeLock" in navigator) wake.current = await navigator.wakeLock.request("screen"); } catch { /* indisponível */ }
  }, []);
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible" && phaseRef.current === "running") void acquireWake(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [acquireWake]);

  const stopWatch = useCallback(() => {
    if (watchId.current != null) { navigator.geolocation.clearWatch(watchId.current); watchId.current = null; }
  }, []);
  const startWatch = useCallback(() => {
    stopWatch();
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        tracker.current.push({ lat: pos.coords.latitude, lng: pos.coords.longitude, alt: pos.coords.altitude, accuracy: pos.coords.accuracy, altAccuracy: pos.coords.altitudeAccuracy, t: pos.timestamp, speed: pos.coords.speed });
        refreshSnap();
      },
      (e) => setError(e.code === 1 ? "Permissão de localização negada. Ative-a nas configurações do navegador." : "Não foi possível obter a posição. Verifique se o GPS está ligado."),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  }, [refreshSnap, stopWatch]);

  // relógio de 1 s + rascunho a cada 10 s
  useEffect(() => {
    if (phase !== "running" && phase !== "paused") return;
    const tick = setInterval(refreshSnap, 1000);
    const save = setInterval(() => {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ tracker: tracker.current.serialize(), startedAt: startedAt.current, savedAt: Date.now() })); } catch { /* cheio/privado */ }
    }, 10_000);
    return () => { clearInterval(tick); clearInterval(save); };
  }, [phase, refreshSnap]);

  useEffect(() => () => { stopWatch(); void wake.current?.release(); }, [stopWatch]);

  async function start() {
    setError(null);
    if (!("geolocation" in navigator)) return setError("Este dispositivo não oferece geolocalização.");
    setPhaseBoth("locating");
    // pede a permissão e confirma que há sinal antes de contar o tempo
    const ok = await new Promise<boolean>((resolve) =>
      navigator.geolocation.getCurrentPosition(() => resolve(true), (e) => { setError(e.code === 1 ? "Permissão de localização negada. Ative-a nas configurações do navegador e tente novamente." : "Sem sinal de GPS. Vá para um local aberto e tente de novo."); resolve(false); }, { enableHighAccuracy: true, timeout: 25_000 }),
    );
    if (!ok) return setPhaseBoth("idle");
    localStorage.removeItem(DRAFT_KEY); setDraft(null);
    tracker.current = new ActivityTracker({ type });
    startedAt.current = Date.now();
    tracker.current.start(startedAt.current);
    setPhaseBoth("running"); startWatch(); void acquireWake(); refreshSnap();
  }

  function resumeDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY)!) as { tracker: SerializedTracker; startedAt: number };
      tracker.current = ActivityTracker.restore(d.tracker);
      startedAt.current = d.startedAt;
      tracker.current.pause(Date.now()); // retomada manual: o tempo de ausência conta como pausa
      setDraft(null); setPhaseBoth("paused"); refreshSnap();
    } catch { setError("Não foi possível recuperar o rascunho."); }
  }
  function discardDraft() { localStorage.removeItem(DRAFT_KEY); setDraft(null); }

  const pause = () => { tracker.current.pause(Date.now()); stopWatch(); setPhaseBoth("paused"); refreshSnap(); };
  const resume = () => { tracker.current.resume(Date.now()); startWatch(); void acquireWake(); setPhaseBoth("running"); refreshSnap(); };

  async function finish() {
    const now = Date.now();
    stopWatch(); void wake.current?.release();
    const pts = tracker.current.getPoints();
    if (pts.length < 2 || tracker.current.distanceM < 50) {
      if (!window.confirm("Distância muito curta para salvar. Descartar a atividade?")) return resume();
      localStorage.removeItem(DRAFT_KEY); tracker.current = new ActivityTracker({ type }); setSnap(null); return setPhaseBoth("idle");
    }
    const durationS = Math.round(tracker.current.movingMs(now) / 1000);
    let s = summarize({ points: pts, type, durationS, weightKg });
    setSummary(s); setPhaseBoth("summary");
    if (s.elevation.source === "none") {
      try {
        const dem = await fetchDemElevations(pts);
        if (dem) { s = summarize({ points: pts, type, durationS, weightKg, dem }); setSummary(s); setDemNote("Altitude do GPS indisponível/imprecisa — elevação estimada por modelo digital (Copernicus DEM 90 m, Open-Meteo)."); }
      } catch { /* mantém sem elevação */ }
    }
  }

  async function save() {
    setPhaseBoth("saving"); setError(null);
    const pts = tracker.current.getPoints();
    const r = await saveGpsActivity({ type, startedAtMs: startedAt.current, summary: summary!, points: pts, weightKg, quality: { ...tracker.current.snapshot(Date.now()).rejected, points: pts.length } });
    if (r.error || !r.id) { setError(r.error ?? "Falha ao salvar."); return setPhaseBoth("summary"); }
    localStorage.removeItem(DRAFT_KEY);
    navigate(`/move/activity/${r.id}`);
  }
  function discard() { if (window.confirm("Descartar esta atividade? Ela não será salva.")) { localStorage.removeItem(DRAFT_KEY); tracker.current = new ActivityTracker({ type }); setSnap(null); setSummary(null); setPhaseBoth("idle"); } }

  const liveKcal = snap && weightKg ? estimateCalories({ type, weightKg, distanceM: snap.distanceM, durationS: snap.movingMs / 1000, elevationGainM: snap.elevation.gainM })?.grossKcal ?? null : null;
  const running = phase === "running" || phase === "paused";
  const q = QUALITY[snap?.quality ?? "searching"];
  const status = phase === "idle" ? { dot: "bg-muted", text: "Pronto para iniciar" } : phase === "locating" ? { dot: "bg-warn", text: "Obtendo sinal de GPS…" } : phase === "summary" || phase === "saving" ? { dot: "bg-muted", text: "Atividade finalizada" } : phase === "paused" ? { dot: "bg-warn", text: "Pausada" } : { dot: q.dot, text: q.label };
  const ModeIcon = type === "run" ? RunIcon : WalkIcon;
  const MODES = [{ to: "/move/run", label: "Corrida", icon: RunIcon }, { to: "/move/walk", label: "Caminhada", icon: WalkIcon }, { to: "/move/treadmill", label: "Esteira", icon: TreadmillIcon }];
  const toggleMap = () => setMapLight((v) => { const n = !v; try { localStorage.setItem("zv.maplight", n ? "1" : "0"); } catch { /* ignore */ } return n; });
  const leave = () => { if (running && !window.confirm("A atividade em andamento será perdida se você sair. Sair mesmo?")) return; navigate("/move"); };

  const header = (
    <header className="relative flex items-start justify-between">
      <RoundBtn label="Voltar" onClick={leave}><ChevronLeft className="size-5" strokeWidth={2} aria-hidden /></RoundBtn>
      <div className="relative text-center">
        <button aria-haspopup="menu" aria-expanded={modeMenu} disabled={running} onClick={() => setModeMenu((v) => !v)} className="t-title inline-flex items-center gap-2 text-[22px] disabled:opacity-100"><span className="grid size-8 place-items-center rounded-[10px] text-ink" style={{ background: type === "run" ? "var(--zv-lime)" : "var(--zv-lav)" }}><ModeIcon className="size-5" strokeWidth={1.9} aria-hidden /></span>{label}{!running && <ChevronDown className="size-5" aria-hidden />}</button>
        <p className="mt-0.5 flex items-center justify-center gap-1.5 text-[13px] text-muted" aria-live="polite"><span className={`size-2 rounded-full ${status.dot}`} aria-hidden />{status.text}{running && snap?.lastAccuracyM != null && ` · ±${Math.round(snap.lastAccuracyM)} m`}</p>
        {modeMenu && !running && (<ul role="menu" className="zv-rise absolute left-1/2 top-full z-[1100] mt-2 w-48 -translate-x-1/2 rounded-[16px] border border-line bg-surface-2 p-1.5 text-left shadow-xl">{MODES.map(({ to, label: l, icon: I }) => (<li key={to} role="none"><button role="menuitem" onClick={() => { setModeMenu(false); navigate(to); }} className="flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-[15px] font-medium hover:bg-surface"><I className="size-5 text-accent" aria-hidden />{l}</button></li>))}</ul>)}
      </div>
      <RoundBtn label="Mais opções" onClick={() => setOpts(true)}><EllipsisVertical className="size-5" aria-hidden /></RoundBtn>
    </header>
  );
  const optionsSheet = (
    <Sheet open={opts} onClose={() => setOpts(false)} title="Opções">
      <ul className="space-y-2 text-[15px] font-medium">
        <li><button onClick={() => { setOpts(false); toggleMap(); }} className="flex w-full items-center gap-3 rounded-[14px] bg-surface-2 px-4 py-3.5"><Layers className="size-5" aria-hidden />Mapa {mapLight ? "escuro" : "claro"}</button></li>
        <li><button onClick={() => { setOpts(false); navigate("/move"); }} className="flex w-full items-center gap-3 rounded-[14px] bg-surface-2 px-4 py-3.5 disabled:opacity-40" disabled={running}><History className="size-5" aria-hidden />Histórico de atividades</button></li>
        {(running || phase === "summary") && <li><button onClick={() => { setOpts(false); discard(); }} className="flex w-full items-center gap-3 rounded-[14px] bg-danger/15 px-4 py-3.5 text-danger"><Trash2 className="size-5" aria-hidden />Descartar atividade</button></li>}
      </ul>
    </Sheet>
  );
  const bestPace = snap?.splits.filter((s) => !s.partial).length ? Math.min(...snap.splits.filter((s) => !s.partial).map((s) => s.paceSPerKm)) : null;
  const mapBlock = (pts: { lat: number; lng: number }[], opts2: { follow?: boolean; startEnd?: boolean } = {}) => (
    <div className="relative">
      <div className="overflow-hidden rounded-[20px] border border-line"><RouteMap points={pts} follow={opts2.follow} showStartEnd={opts2.startEnd} height={300} light={mapLight} /></div>
      <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-3">
        <button aria-label={`Alternar mapa ${mapLight ? "escuro" : "claro"}`} onClick={toggleMap} className="zv-press grid size-11 place-items-center rounded-[12px] border border-white/10 bg-[#1b1b1b]/85 text-white shadow-lg backdrop-blur"><Layers className="size-6" aria-hidden /></button>
        <button aria-label="Centralizar na minha posição" onClick={() => setFollow(true)} className="zv-press grid size-11 place-items-center rounded-[12px] border border-white/10 bg-[#1b1b1b]/85 text-white shadow-lg backdrop-blur"><Navigation className="size-6" aria-hidden /></button>
      </div>
    </div>
  );

  // ───────── resumo pós-atividade ─────────
  if ((phase === "summary" || phase === "saving") && summary) {
    const newDistance = records.longestM != null && summary.distanceM > records.longestM;
    const newPace = summary.distanceM >= 1000 && summary.avgPaceSPerKm != null && (records.bestAvgPace == null || summary.avgPaceSPerKm < records.bestAvgPace);
    return (
      <div className="space-y-5">
        {header}{optionsSheet}
        <BigMetrics distanceM={summary.distanceM} durationS={summary.durationS} avgPace={summary.avgPaceSPerKm} kcal={summary.calories?.grossKcal ?? null} elevGain={summary.elevation.gainM} elevSource={summary.elevation.source} />
        {(newDistance || newPace) && <div className="flex flex-wrap gap-2">{newDistance && <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-lime px-3 py-1.5 text-xs font-semibold text-ink"><Medal className="size-3.5" aria-hidden />Nova maior distância</span>}{newPace && <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-lav px-3 py-1.5 text-xs font-semibold text-ink"><Medal className="size-3.5" aria-hidden />Novo melhor ritmo médio</span>}</div>}
        {mapBlock(mapPoints, { startEnd: true })}
        <MiniStats items={[{ icon: Gauge, label: "Vel. média", value: summary.avgSpeedKmh != null ? `${summary.avgSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km/h` : "—" }, { icon: Medal, label: "Melhor ritmo", value: summary.bestPaceSPerKm != null ? `${formatPace(summary.bestPaceSPerKm)} min/km` : "—" }, { icon: Mountain, label: "Ganho de elev.", value: summary.elevation.gainM != null ? `+${Math.round(summary.elevation.gainM)} m` : "—" }]} />
        <Card><SectionTitle>Parciais por quilômetro</SectionTitle><SplitsTable splits={summary.splits} /></Card>
        <CalorieNote summary={summary} />
        {demNote && <Notice>{demNote}</Notice>}
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex flex-wrap gap-3"><Button size="lg" className="flex-1" disabled={phase === "saving"} onClick={save}>{phase === "saving" ? "Salvando…" : "Salvar atividade"}</Button><Button size="lg" variant="secondary" disabled={phase === "saving"} onClick={discard}>Descartar</Button></div>
      </div>
    );
  }

  // ───────── antes de iniciar ─────────
  if (phase === "idle" || phase === "locating") {
    return (
      <div className="space-y-5">
        {header}{optionsSheet}
        <BigMetrics distanceM={0} durationS={0} avgPace={null} kcal={null} elevGain={null} />
        <div className="grid min-h-[220px] place-items-center rounded-[24px] bg-surface px-6 text-center"><div><MapPin className="mx-auto size-9 text-muted" aria-hidden /><p className="mt-2 font-semibold">O percurso aparece aqui</p><p className="mt-1 text-sm text-muted">Ao iniciar, o mapa desenha seu trajeto em tempo real.</p></div></div>
        {draft && (<Notice kind="warn" title="Atividade não finalizada encontrada">Havia uma {label.toLowerCase()} com {formatKm(draft.km)} km em andamento. Deseja recuperá-la?<span className="mt-2 flex gap-2"><Button size="sm" onClick={resumeDraft}>Recuperar</Button><Button size="sm" variant="ghost" onClick={discardDraft}>Descartar</Button></span></Notice>)}
        <Button size="lg" className="w-full" onClick={start} disabled={phase === "locating"}><Play className="size-5" aria-hidden />{phase === "locating" ? "Obtendo sinal de GPS…" : "Iniciar atividade"}</Button>
        {error && <Notice kind="error">{error}</Notice>}
        {!weightKg && <Notice>Sem peso registrado, as calorias não serão estimadas. <Link to="/body" className="underline">Registrar peso</Link></Notice>}
        <Notice>Navegadores podem pausar o GPS quando a tela é bloqueada. Mantenha a tela ligada (o ZENNVY solicita isso ao dispositivo) e o app aberto durante o treino. Nesta versão o GPS não continua com a tela bloqueada.</Notice>
      </div>
    );
  }

  // ───────── ao vivo ─────────
  const weak = snap && (snap.quality === "poor" || snap.quality === "lost");
  return (
    <div className="space-y-5">
      {header}{optionsSheet}
      {weak && phase === "running" && <Notice kind="warn" title="GPS fraco"><span className="flex items-center gap-2"><TriangleAlert className="size-4 shrink-0" aria-hidden />A distância pode ficar imprecisa. Procure um local aberto, longe de prédios altos.</span></Notice>}
      <BigMetrics distanceM={snap?.distanceM ?? 0} durationS={Math.round((snap?.movingMs ?? 0) / 1000)} avgPace={snap?.avgPaceSPerKm ?? null} kcal={liveKcal} elevGain={snap?.elevation.gainM ?? null} elevSource={snap?.elevation.source} />
      {mapBlock(mapPoints, { follow: follow && phase === "running" })}
      <MiniStats items={[{ icon: Gauge, label: "Vel. média", value: snap?.avgSpeedKmh != null ? `${snap.avgSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km/h` : "—" }, { icon: Medal, label: "Melhor ritmo", value: bestPace != null ? `${formatPace(bestPace)} min/km` : "—" }, { icon: Mountain, label: "Ganho de elev.", value: snap?.elevation.gainM != null ? `+${Math.round(snap.elevation.gainM)} m` : "—" }]} />
      <p className="text-center text-sm text-muted">Ritmo atual <b className="tnum text-fg">{formatPace(snap?.currentPaceSPerKm)}</b> min/km · Altitude <b className="tnum text-fg">{snap?.elevation.currentAltM != null ? `${Math.round(snap.elevation.currentAltM)} m` : "—"}</b></p>
      <div className="sticky bottom-[118px] z-30 flex gap-3">
        {phase === "running" ? <Button size="lg" variant="secondary" className="flex-1 shadow-lg" onClick={pause}><Pause className="size-5" aria-hidden />Pausar</Button> : <Button size="lg" className="flex-1 shadow-lg" onClick={resume}><Play className="size-5" aria-hidden />Continuar</Button>}
        <Button size="lg" variant="danger" className="flex-1 bg-[#3a1f1c] shadow-lg" onClick={finish}><Square className="size-5" aria-hidden />Finalizar</Button>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
