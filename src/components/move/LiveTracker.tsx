"use client";

import { Pause, Play, Square, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RouteMap } from "./DynamicMap";
import { BigMetrics, CalorieNote, SplitsTable } from "./SummaryView";
import { saveGpsActivity } from "@/modules/activity/actions";
import { estimateCalories } from "@/modules/activity/calories";
import { formatKm, formatPace } from "@/modules/activity/geo";
import { packRoute, summarize, type ActivitySummary } from "@/modules/activity/summary";
import { ActivityTracker, type SerializedTracker } from "@/modules/activity/tracker";
import type { GpsQuality, LiveSnapshot } from "@/modules/activity/types";
import { grantConsent } from "@/modules/auth/consent-actions";
import { Button } from "@/components/ui/Button";
import { Card, SectionTitle, Stat } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";

const DRAFT_KEY = "zv.activity.draft.v1";
type Phase = "idle" | "locating" | "running" | "paused" | "summary" | "saving";
export interface Records { longestM: number | null; bestAvgPace: number | null }

const QUALITY: Record<GpsQuality, { label: string; cls: string }> = {
  searching: { label: "Buscando GPS…", cls: "bg-surface-2 text-muted" },
  good: { label: "GPS bom", cls: "bg-ok/15 text-ok" },
  fair: { label: "GPS razoável", cls: "bg-warn/15 text-warn" },
  poor: { label: "GPS fraco", cls: "bg-danger/15 text-danger" },
  lost: { label: "Sinal perdido", cls: "bg-danger/15 text-danger" },
};

export function LiveTracker({ type, weightKg, locationConsent, records }: { type: "run" | "walk"; weightKg: number | null; locationConsent: boolean; records: Records }) {
  const router = useRouter();
  const label = type === "run" ? "Corrida" : "Caminhada";
  const [consent, setConsent] = useState(locationConsent);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [snap, setSnap] = useState<LiveSnapshot | null>(null);
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [draft, setDraft] = useState<{ km: number; at: number } | null>(null);
  const [demNote, setDemNote] = useState<string | null>(null);
  const [mapPoints, setMapPoints] = useState<{ lat: number; lng: number }[]>([]);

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
        const res = await fetch("/api/elevation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ points: pts.map((p) => [p.lat, p.lng]) }) });
        if (res.ok) { const j = (await res.json()) as { elevation: (number | null)[]; source: string }; s = summarize({ points: pts, type, durationS, weightKg, dem: j.elevation }); setSummary(s); setDemNote(`Altitude do GPS indisponível/imprecisa — elevação estimada por modelo digital (${j.source}).`); }
      } catch { /* mantém sem elevação */ }
    }
  }

  async function save() {
    setPhaseBoth("saving"); setError(null);
    const pts = tracker.current.getPoints();
    const r = await saveGpsActivity({
      type, startedAt: new Date(startedAt.current).toISOString(), durationS: summary!.durationS, route: packRoute(pts),
      gpsQuality: { ...tracker.current.snapshot(Date.now()).rejected, points: pts.length },
    });
    if (r.error || !r.id) { setError(r.error ?? "Falha ao salvar."); return setPhaseBoth("summary"); }
    localStorage.removeItem(DRAFT_KEY);
    router.push(`/move/${r.id}`);
  }
  function discard() { if (window.confirm("Descartar esta atividade? Ela não será salva.")) { localStorage.removeItem(DRAFT_KEY); tracker.current = new ActivityTracker({ type }); setSnap(null); setSummary(null); setPhaseBoth("idle"); } }

  const liveKcal = snap && weightKg ? estimateCalories({ type, weightKg, distanceM: snap.distanceM, durationS: snap.movingMs / 1000, elevationGainM: snap.elevation.gainM })?.grossKcal ?? null : null;

  // ───────── resumo pós-atividade ─────────
  if ((phase === "summary" || phase === "saving") && summary) {
    const newDistance = records.longestM != null && summary.distanceM > records.longestM;
    const newPace = summary.distanceM >= 1000 && summary.avgPaceSPerKm != null && (records.bestAvgPace == null || summary.avgPaceSPerKm < records.bestAvgPace);
    return (
      <div className="space-y-4">
        <Card>
          <SectionTitle>Resumo · {label}</SectionTitle>
          <BigMetrics distanceM={summary.distanceM} durationS={summary.durationS} avgPace={summary.avgPaceSPerKm} kcal={summary.calories?.grossKcal ?? null} elevGain={summary.elevation.gainM} elevSource={summary.elevation.source} />
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
            <Stat label="Melhor ritmo (km)" value={formatPace(summary.bestPaceSPerKm)} unit="min/km" />
            <Stat label="Velocidade média" value={summary.avgSpeedKmh != null ? summary.avgSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} unit="km/h" />
            <Stat label="Altitude mín./máx." value={summary.elevation.minAltM != null ? `${Math.round(summary.elevation.minAltM)}–${Math.round(summary.elevation.maxAltM!)}` : "—"} unit={summary.elevation.minAltM != null ? "m" : undefined} />
            <Stat label="Perda de elevação" value={summary.elevation.lossM != null ? Math.round(summary.elevation.lossM) : "—"} unit={summary.elevation.lossM != null ? "m" : undefined} />
          </div>
          {(newDistance || newPace) && <div className="mt-4 flex flex-wrap gap-2">{newDistance && <span className="rounded-full bg-brand px-3 py-1 text-xs font-black text-ink">🏆 Nova maior distância</span>}{newPace && <span className="rounded-full bg-brand px-3 py-1 text-xs font-black text-ink">🏆 Novo melhor ritmo médio</span>}</div>}
        </Card>
        <RouteMap points={mapPoints} height={300} showStartEnd />
        <Card><SectionTitle>Parciais por quilômetro</SectionTitle><SplitsTable splits={summary.splits} /></Card>
        <CalorieNote summary={summary} />
        {demNote && <Notice>{demNote}</Notice>}
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex flex-wrap gap-3">
          <Button size="lg" disabled={phase === "saving"} onClick={save}>{phase === "saving" ? "Salvando…" : "Salvar atividade"}</Button>
          <Button size="lg" variant="ghost" disabled={phase === "saving"} onClick={discard}>Descartar</Button>
        </div>
      </div>
    );
  }

  // ───────── antes de iniciar ─────────
  if (phase === "idle" || phase === "locating") {
    return (
      <div className="space-y-4">
        <Card>
          <SectionTitle>{label}</SectionTitle>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-3"><Stat big label="Distância" value="0,00" unit="km" /></div>
            <Stat label="Tempo" value="00:00" /><Stat label="Ritmo" value="Aguardando início" />
          </div>
        </Card>
        {draft && (
          <Notice kind="warn" title="Atividade não finalizada encontrada">
            Havia uma {label.toLowerCase()} com {formatKm(draft.km)} km em andamento. Deseja recuperá-la?
            <span className="mt-2 flex gap-2"><Button size="sm" onClick={resumeDraft}>Recuperar</Button><Button size="sm" variant="ghost" onClick={discardDraft}>Descartar</Button></span>
          </Notice>
        )}
        {!consent ? (
          <Notice title="Autorize o uso da localização">
            Para registrar o percurso, o ZENNVY precisa da sua autorização para usar o GPS. O trajeto só é salvo se você confirmar ao final. O navegador ainda pedirá permissão.
            <span className="mt-2 block"><Button size="sm" onClick={async () => { const r = await grantConsent("location"); if (r.ok) setConsent(true); else setError(r.error ?? "Falha."); }}>Autorizar localização</Button></span>
          </Notice>
        ) : (
          <Button size="lg" className="w-full" onClick={start} disabled={phase === "locating"}>{phase === "locating" ? "Obtendo sinal de GPS…" : "Iniciar atividade"}</Button>
        )}
        {error && <Notice kind="error">{error}</Notice>}
        {!weightKg && <Notice>Sem peso registrado, as calorias não serão estimadas. <Link href="/body" className="underline">Registrar peso</Link></Notice>}
        <Notice>Navegadores podem pausar o GPS quando a tela é bloqueada ou o app vai para segundo plano. Mantenha a tela ligada (o ZENNVY solicita isso ao dispositivo) e o app aberto durante o treino.</Notice>
      </div>
    );
  }

  // ───────── ao vivo ─────────
  const q = QUALITY[snap?.quality ?? "searching"];
  const weak = snap && (snap.quality === "poor" || snap.quality === "lost");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{label}{phase === "paused" && " · pausada"}</span>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${q.cls}`} aria-live="polite">{q.label}{snap?.lastAccuracyM != null && ` · ±${Math.round(snap.lastAccuracyM)} m`}</span>
      </div>
      {weak && phase === "running" && <Notice kind="warn" title="GPS fraco"><span className="flex items-center gap-2"><TriangleAlert className="size-4" aria-hidden />A distância pode ficar imprecisa. Procure um local aberto, longe de prédios altos.</span></Notice>}
      <Card className={phase === "running" ? "" : "opacity-90"}>
        <BigMetrics distanceM={snap?.distanceM ?? 0} durationS={Math.round((snap?.movingMs ?? 0) / 1000)} avgPace={snap?.avgPaceSPerKm ?? null} kcal={liveKcal} elevGain={snap?.elevation.gainM ?? null} elevSource={snap?.elevation.source} />
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
          <Stat label="Ritmo atual" value={formatPace(snap?.currentPaceSPerKm)} unit="min/km" />
          <Stat label="Velocidade" value={snap?.currentSpeedKmh != null ? snap.currentSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"} unit="km/h" hint={snap?.avgSpeedKmh != null ? `média ${snap.avgSpeedKmh.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : undefined} />
          <Stat label="Altitude" value={snap?.elevation.currentAltM != null ? Math.round(snap.elevation.currentAltM) : "—"} unit={snap?.elevation.currentAltM != null ? "m" : undefined} />
          <Stat label="Último km" value={snap?.splits.filter((s) => !s.partial).at(-1) ? formatPace(snap!.splits.filter((s) => !s.partial).at(-1)!.paceSPerKm) : "—"} unit="min/km" />
        </div>
      </Card>
      <RouteMap points={mapPoints} follow={phase === "running"} height={260} />
      <div className="sticky bottom-20 z-30 flex gap-3 lg:bottom-4">
        {phase === "running" ? (
          <Button size="lg" variant="secondary" className="flex-1" onClick={pause}><Pause className="size-5" aria-hidden />Pausar</Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={resume}><Play className="size-5" aria-hidden />Continuar</Button>
        )}
        <Button size="lg" variant="danger" className="flex-1" onClick={finish}><Square className="size-5" aria-hidden />Finalizar</Button>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
