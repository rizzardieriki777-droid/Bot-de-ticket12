import { haversine, isValidCoordinate, LatLngKalman } from "./geo";
import { computeElevation } from "./elevation";
import type { ActivityType, GpsQuality, LiveSnapshot, RawFix, RejectReason, Split, TrackPoint } from "./types";

export interface TrackerOptions {
  type: Exclude<ActivityType, "treadmill">;
  /** acima disso a leitura é descartada (m) */
  maxAccuracyM?: number;
  /** velocidade máxima plausível (m/s). 12,5 m/s ≈ 45 km/h */
  maxSpeedMps?: number;
  /** janela do ritmo atual (ms) */
  paceWindowMs?: number;
}

const MAX_CONSECUTIVE_JUMPS = 5;
const DEFAULTS = { maxAccuracyM: 35, maxSpeedMps: 12.5, paceWindowMs: 20_000 };

export interface SerializedTracker {
  v: 1;
  type: TrackerOptions["type"];
  startT: number;
  pausedMs: number;
  points: TrackPoint[];
}

/**
 * Motor de rastreamento. Puro e incremental: recebe leituras brutas do GPS,
 * filtra ruído, valida deslocamentos, suaviza posição (Kalman) e acumula distância,
 * tempo ativo, ritmo, splits e elevação. Não depende de DOM nem de relógio global,
 * o que o torna testável com trilhas sintéticas e reaproveitável em app nativo.
 */
export class ActivityTracker {
  private readonly opt: Required<TrackerOptions>;
  private readonly kalman = new LatLngKalman();
  private points: TrackPoint[] = [];
  private startT: number | null = null;
  private pausedMs = 0;
  private pausedAt: number | null = null;
  private lastRawT = -Infinity;
  private lastRaw: RawFix | null = null;
  private consecutiveJumps = 0;
  private lastFixAccuracy: number | null = null;
  private lastFixWall: number | null = null;
  /** true após pausa/restauração: o próximo ponto abre um novo trecho sem somar distância */
  private anchorBroken = false;
  private rejected: Record<RejectReason, number> = {
    invalid_coordinates: 0, low_accuracy: 0, out_of_order: 0, impossible_jump: 0, stationary_jitter: 0, paused: 0,
  };

  constructor(options: TrackerOptions) {
    this.opt = { ...DEFAULTS, ...options };
  }

  get isPaused() { return this.pausedAt != null; }
  get hasStarted() { return this.startT != null; }

  start(t: number) {
    if (this.startT == null) this.startT = t;
  }

  pause(t: number) {
    if (this.startT != null && this.pausedAt == null) this.pausedAt = t;
  }

  resume(t: number) {
    if (this.pausedAt != null) {
      this.pausedMs += Math.max(0, t - this.pausedAt);
      this.pausedAt = null;
      // evita somar a distância percorrida durante a pausa
      this.kalman.reset();
      this.anchorBroken = true;
    }
  }

  /** Processa uma leitura. Retorna `null` se aceita ou o motivo da rejeição. */
  push(fix: RawFix): RejectReason | null {
    if (this.startT == null) this.start(fix.t);
    if (this.pausedAt != null) return this.reject("paused");
    if (!isValidCoordinate(fix.lat, fix.lng) || !Number.isFinite(fix.accuracy) || !Number.isFinite(fix.t)) {
      return this.reject("invalid_coordinates");
    }
    if (fix.t <= this.lastRawT) return this.reject("out_of_order");
    this.lastFixWall = fix.t;
    this.lastFixAccuracy = fix.accuracy;
    if (fix.accuracy > this.opt.maxAccuracyM) return this.reject("low_accuracy");

    // 1) deslocamento fisicamente impossível entre leituras brutas consecutivas
    let reanchor = this.anchorBroken;
    if (this.lastRaw && !reanchor) {
      const dtS = (fix.t - this.lastRaw.t) / 1000;
      const speed = haversine(this.lastRaw, fix) / dtS;
      if (speed > this.opt.maxSpeedMps) {
        // Se várias leituras seguidas "discordam" da última, a última é que estava errada: reancora.
        if (++this.consecutiveJumps < MAX_CONSECUTIVE_JUMPS) return this.reject("impossible_jump");
        reanchor = true;
        this.kalman.reset();
      }
    }
    this.consecutiveJumps = 0;
    this.lastRaw = fix;
    this.lastRawT = fix.t;

    // 2) suavização Kalman (todas as leituras válidas alimentam o filtro, mesmo as descartadas depois)
    if (reanchor) this.kalman.reset();
    const sm = this.kalman.process(fix.lat, fix.lng, fix.accuracy, fix.t);

    // 3) zona morta: movimento dentro do ruído da posição suavizada = parado
    const last = this.points[this.points.length - 1];
    let step = 0;
    if (last && !reanchor) {
      step = haversine(last, sm);
      const radius = Math.max(2.5, 0.75 * Math.min(fix.accuracy, 20));
      const deviceMoving = fix.speed != null && fix.speed >= 1;
      if (step < radius && !deviceMoving) return this.reject("stationary_jitter");
    }

    const at = Math.max(0, fix.t - this.startT! - this.pausedMs);
    this.points.push({
      lat: sm.lat, lng: sm.lng,
      alt: fix.alt ?? null, altAccuracy: fix.altAccuracy ?? null,
      t: fix.t, at, d: (last?.d ?? 0) + step, accuracy: fix.accuracy,
    });
    this.anchorBroken = false;
    return null;
  }

  private reject(r: RejectReason): RejectReason {
    this.rejected[r]++;
    return r;
  }

  getPoints(): readonly TrackPoint[] { return this.points; }

  /** Tempo ativo em ms (relógio − pausas). */
  movingMs(now: number): number {
    if (this.startT == null) return 0;
    const pausedNow = this.pausedAt != null ? now - this.pausedAt : 0;
    return Math.max(0, now - this.startT - this.pausedMs - pausedNow);
  }

  get distanceM(): number { return this.points[this.points.length - 1]?.d ?? 0; }

  /** Ritmo atual: distância / tempo numa janela recente (≥ ~15 m para evitar saltos). */
  private currentPace(): number | null {
    const n = this.points.length;
    if (n < 2) return null;
    const end = this.points[n - 1]!;
    let i = n - 2;
    while (i > 0 && end.at - this.points[i]!.at < this.opt.paceWindowMs) i--;
    const start = this.points[i]!;
    const dist = end.d - start.d;
    const dt = (end.at - start.at) / 1000;
    if (dt <= 0 || dist < 8) return null;
    const mps = dist / dt;
    return mps > 0.3 ? 1000 / mps : null;
  }

  quality(now: number): GpsQuality {
    if (this.lastFixWall == null) return "searching";
    if (now - this.lastFixWall > 15_000) return "lost";
    const a = this.lastFixAccuracy ?? Infinity;
    if (a <= 10) return "good";
    if (a <= 20) return "fair";
    return "poor";
  }

  snapshot(now: number): LiveSnapshot {
    const moving = this.movingMs(now);
    const dist = this.distanceM;
    const avgMps = moving > 0 ? dist / (moving / 1000) : 0;
    const cur = this.currentPace();
    const splits = computeSplits(this.points);
    const full = splits.filter((s) => !s.partial);
    const elevation = computeElevation(this.points);
    return {
      distanceM: dist,
      movingMs: moving,
      avgPaceSPerKm: dist >= 20 && avgMps > 0.1 ? 1000 / avgMps : null,
      currentPaceSPerKm: cur,
      avgSpeedKmh: dist >= 20 ? avgMps * 3.6 : null,
      currentSpeedKmh: cur ? (1000 / cur) * 3.6 : null,
      bestPaceSPerKm: full.length ? Math.min(...full.map((s) => s.paceSPerKm)) : null,
      elevation,
      splits,
      quality: this.quality(now),
      lastAccuracyM: this.lastFixAccuracy,
      pointCount: this.points.length,
      rejected: { ...this.rejected },
      paused: this.isPaused,
    };
  }

  serialize(): SerializedTracker {
    return { v: 1, type: this.opt.type, startT: this.startT ?? 0, pausedMs: this.pausedMs, points: this.points };
  }

  static restore(s: SerializedTracker): ActivityTracker {
    const t = new ActivityTracker({ type: s.type });
    t.startT = s.startT || null;
    t.pausedMs = s.pausedMs;
    t.points = s.points;
    t.lastRawT = s.points[s.points.length - 1]?.t ?? -Infinity;
    // após restaurar, a próxima leitura inicia novo trecho (não soma o intervalo sem dados)
    t.anchorBroken = true;
    return t;
  }
}

/**
 * Parciais por quilômetro com interpolação linear do tempo no ponto exato de cada km.
 * O último trecho (incompleto) é marcado como `partial` quando ≥ 50 m.
 */
export function computeSplits(points: readonly TrackPoint[]): Split[] {
  if (points.length < 2) return [];
  const splits: Split[] = [];
  let nextKm = 1000;
  let splitStartAt = 0;
  let splitStartD = 0;
  let splitStartIdx = 0;
  const gainBetween = (i0: number, i1: number): number | null => {
    const slice = points.slice(i0, i1 + 1);
    const e = computeElevation(slice);
    return e.source === "gps" ? e.gainM : null;
  };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    while (b.d >= nextKm && b.d > a.d) {
      const frac = (nextKm - a.d) / (b.d - a.d);
      const atCross = a.at + frac * (b.at - a.at);
      const dur = (atCross - splitStartAt) / 1000;
      const dist = nextKm - splitStartD;
      splits.push({
        km: splits.length + 1, distanceM: dist, durationS: dur,
        paceSPerKm: dur / (dist / 1000), elevationGainM: gainBetween(splitStartIdx, i), partial: false,
      });
      splitStartAt = atCross; splitStartD = nextKm; splitStartIdx = i;
      nextKm += 1000;
    }
  }
  const last = points[points.length - 1]!;
  const remDist = last.d - splitStartD;
  if (remDist >= 50) {
    const dur = (last.at - splitStartAt) / 1000;
    if (dur > 0) {
      splits.push({
        km: splits.length + 1, distanceM: remDist, durationS: dur,
        paceSPerKm: dur / (remDist / 1000), elevationGainM: gainBetween(splitStartIdx, points.length - 1), partial: true,
      });
    }
  }
  return splits;
}
