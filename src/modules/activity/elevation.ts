import type { ElevationResult } from "./types";

/** Mediana móvel (janela ímpar) — remove picos isolados típicos do GPS. */
export function medianFilter(values: (number | null)[], window = 5): (number | null)[] {
  const half = Math.floor(window / 2);
  return values.map((v, i) => {
    if (v == null) return null;
    const slice: number[] = [];
    for (let j = Math.max(0, i - half); j <= Math.min(values.length - 1, i + half); j++) {
      const x = values[j];
      if (x != null) slice.push(x);
    }
    slice.sort((a, b) => a - b);
    return slice[Math.floor(slice.length / 2)] ?? v;
  });
}

/** Média móvel exponencial (alpha menor = mais suave). */
export function ema(values: (number | null)[], alpha = 0.25): (number | null)[] {
  let prev: number | null = null;
  return values.map((v) => {
    if (v == null) return prev;
    prev = prev == null ? v : prev + alpha * (v - prev);
    return prev;
  });
}

export function smoothAltitudes(alts: (number | null)[]): (number | null)[] {
  return ema(medianFilter(alts, 5), 0.3);
}

/**
 * Ganho/perda com histerese: só conta uma variação depois que ela excede `threshold` metros
 * em relação ao último ponto de referência. Oscilações de GPS menores que o limiar são ignoradas,
 * em vez de somadas indiscriminadamente.
 */
export function gainLossWithHysteresis(series: (number | null)[], threshold = 3): { gain: number; loss: number } {
  const alts = series.filter((x): x is number => x != null);
  if (alts.length < 2) return { gain: 0, loss: 0 };
  let ref = alts[0]!;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < alts.length; i++) {
    const delta = alts[i]! - ref;
    if (delta >= threshold) { gain += delta; ref = alts[i]!; }
    else if (delta <= -threshold) { loss += -delta; ref = alts[i]!; }
  }
  return { gain, loss };
}

export interface ElevationInput {
  alt: number | null;
  altAccuracy: number | null;
}

/** Quantidade mínima de pontos com altitude para confiar na altitude do GPS. */
const MIN_COVERAGE = 0.7;
/** Altitude do GPS com precisão pior que isto é considerada pouco confiável. */
const MAX_ALT_ACCURACY_M = 15;

/**
 * Calcula elevação distinguindo altitude absoluta (atual/mín/máx) de ganho acumulado.
 * Fonte: altitude do GPS quando houver cobertura e precisão suficientes; caso contrário,
 * modelo digital de elevação (`dem`, uma altitude por ponto) quando fornecido; senão, sem dado.
 * Nunca devolve 0 inventado: sem dados → null.
 */
export function computeElevation(points: readonly ElevationInput[], dem?: (number | null)[] | null): ElevationResult {
  const gpsAlts = points.map((p) => p.alt);
  const withAlt = points.filter((p) => p.alt != null);
  const goodAcc = withAlt.filter((p) => p.altAccuracy == null || p.altAccuracy <= MAX_ALT_ACCURACY_M);
  const gpsUsable =
    points.length >= 2 && withAlt.length / points.length >= MIN_COVERAGE && goodAcc.length / Math.max(1, withAlt.length) >= 0.6;

  let source: ElevationResult["source"] = "none";
  let series: (number | null)[] = [];
  let threshold = 3;
  if (gpsUsable) {
    source = "gps";
    series = smoothAltitudes(gpsAlts);
  } else if (dem && dem.length === points.length && dem.filter((x) => x != null).length >= 2) {
    source = "dem";
    series = ema(dem, 0.5);
    threshold = 2; // DEM é naturalmente mais liso; limiar menor
  }
  if (source === "none") {
    const lastAlt = [...gpsAlts].reverse().find((x) => x != null) ?? null;
    return { gainM: null, lossM: null, minAltM: null, maxAltM: null, currentAltM: lastAlt, source, smoothed: gpsAlts };
  }
  const valid = series.filter((x): x is number => x != null);
  const { gain, loss } = gainLossWithHysteresis(series, threshold);
  return {
    gainM: Math.round(gain * 10) / 10,
    lossM: Math.round(loss * 10) / 10,
    minAltM: Math.min(...valid),
    maxAltM: Math.max(...valid),
    currentAltM: valid[valid.length - 1] ?? null,
    source,
    smoothed: series,
  };
}
