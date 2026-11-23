import { describe, expect, it } from "vitest";
import { haversine, formatPace, formatDuration } from "./geo";
import { ActivityTracker, computeSplits } from "./tracker";
import { gainLossWithHysteresis, computeElevation } from "./elevation";
import { estimateCalories, heartRateCalories, treadmillStats } from "./calories";
import type { RawFix } from "./types";

const M_PER_DEG_LAT = 111_194.9;
const T0 = 1_700_000_000_000;

/** PRNG determinístico (mulberry32) — testes reproduzíveis. */
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
}

/** Trilha reta para o norte a `speed` m/s, 1 Hz, com ruído gaussiano de σ metros. */
function straightTrack(opts: { seconds: number; speed: number; noise?: number; acc?: number; seed?: number; altFn?: (s: number) => number; altNoise?: number }): RawFix[] {
  const r = rng(opts.seed ?? 1);
  const out: RawFix[] = [];
  for (let s = 0; s <= opts.seconds; s++) {
    const n = opts.noise ?? 0;
    const dy = (opts.speed * s + gauss(r) * n) / M_PER_DEG_LAT;
    const dx = (gauss(r) * n) / (M_PER_DEG_LAT * Math.cos((-23.55 * Math.PI) / 180));
    out.push({
      lat: -23.55 + dy, lng: -46.63 + dx, accuracy: opts.acc ?? 5, t: T0 + s * 1000,
      alt: opts.altFn ? opts.altFn(s) + gauss(r) * (opts.altNoise ?? 0) : null, altAccuracy: 6,
    });
  }
  return out;
}

describe("geo", () => {
  it("haversine: 1° de latitude ≈ 111,19 km", () => {
    expect(haversine({ lat: 0, lng: 10 }, { lat: 1, lng: 10 })).toBeCloseTo(111_195, -2);
  });
  it("formata ritmo e duração", () => {
    expect(formatPace(332)).toBe("05:32");
    expect(formatPace(null)).toBe("--:--");
    expect(formatDuration(1739)).toBe("28:59");
    expect(formatDuration(3725)).toBe("1:02:05");
  });
});

describe("ActivityTracker", () => {
  it("mede ~distância real em trilha limpa (3 m/s por 5 min = 900 m)", () => {
    const t = new ActivityTracker({ type: "run" });
    for (const f of straightTrack({ seconds: 300, speed: 3 })) t.push(f);
    expect(t.distanceM).toBeGreaterThan(890);
    expect(t.distanceM).toBeLessThan(910);
  });

  it("com ruído de GPS (σ=3 m) o erro de distância fica pequeno graças ao filtro", () => {
    const t = new ActivityTracker({ type: "run" });
    const fixes = straightTrack({ seconds: 600, speed: 3, noise: 3, acc: 6, seed: 7 });
    for (const f of fixes) t.push(f);
    const truth = 1800;
    // distância "ingênua" somando todos os pontos brutos
    let naive = 0;
    for (let i = 1; i < fixes.length; i++) naive += haversine(fixes[i - 1]!, fixes[i]!);
    const err = Math.abs(t.distanceM - truth) / truth;
    expect(err).toBeLessThan(0.06);
    expect(naive).toBeGreaterThan(t.distanceM * 1.2); // sem filtro seria bem pior
  });

  it("rejeita precisão ruim, saltos impossíveis, coordenadas inválidas e fora de ordem", () => {
    const t = new ActivityTracker({ type: "run" });
    const base = straightTrack({ seconds: 5, speed: 3 });
    base.forEach((f) => t.push(f));
    expect(t.push({ ...base[5]!, t: T0 + 6000, accuracy: 80 })).toBe("low_accuracy");
    expect(t.push({ lat: -23.5, lng: -46.63, accuracy: 5, t: T0 + 7000 })).toBe("impossible_jump");
    expect(t.push({ lat: NaN, lng: 0, accuracy: 5, t: T0 + 8000 })).toBe("invalid_coordinates");
    expect(t.push({ lat: 0, lng: 0, accuracy: 5, t: T0 + 8500 })).toBe("invalid_coordinates");
    expect(t.push({ ...base[2]!, t: T0 + 2000 })).toBe("out_of_order");
    const r = t.snapshot(T0 + 9000).rejected;
    expect(r.low_accuracy).toBe(1);
    expect(r.impossible_jump).toBe(1);
  });

  it("parado com GPS oscilando não acumula distância", () => {
    const t = new ActivityTracker({ type: "walk" });
    const r = rng(3);
    for (let s = 0; s < 120; s++) {
      t.push({ lat: -23.55 + (gauss(r) * 2) / M_PER_DEG_LAT, lng: -46.63 + (gauss(r) * 2) / M_PER_DEG_LAT, accuracy: 8, t: T0 + s * 1000 });
    }
    expect(t.distanceM).toBeLessThan(25);
  });

  it("pausa não soma distância nem tempo", () => {
    const t = new ActivityTracker({ type: "run" });
    const fixes = straightTrack({ seconds: 100, speed: 3 });
    fixes.slice(0, 31).forEach((f) => t.push(f)); // 30 s => 90 m
    t.pause(T0 + 30_000);
    // usuário é carregado 500 m durante a pausa (leituras ignoradas)
    expect(t.push({ ...fixes[50]!, t: T0 + 50_000 })).toBe("paused");
    t.resume(T0 + 60_000); // 30 s pausado
    fixes.slice(61).forEach((f) => t.push(f)); // continua daqui (pos 61 s => 183 m)
    const snap = t.snapshot(T0 + 100_000);
    expect(snap.movingMs).toBe(70_000);
    // 30 s antes + 39 s depois a 3 m/s ≈ 207 m (o trecho 30→61 s não conta)
    expect(snap.distanceM).toBeGreaterThan(190);
    expect(snap.distanceM).toBeLessThan(225);
  });

  it("ritmo médio e atual coerentes (3,33 m/s ≈ 05:00 min/km)", () => {
    const t = new ActivityTracker({ type: "run" });
    for (const f of straightTrack({ seconds: 300, speed: 1000 / 300 })) t.push(f);
    const s = t.snapshot(T0 + 300_000);
    expect(s.avgPaceSPerKm).toBeGreaterThan(295);
    expect(s.avgPaceSPerKm).toBeLessThan(305);
    expect(s.currentPaceSPerKm).toBeGreaterThan(290);
    expect(s.currentPaceSPerKm).toBeLessThan(310);
    expect(s.avgSpeedKmh).toBeCloseTo(12, 0);
  });

  it("parciais por km com interpolação (5:00/km)", () => {
    const t = new ActivityTracker({ type: "run" });
    for (const f of straightTrack({ seconds: 750, speed: 1000 / 300 })) t.push(f); // 2,5 km
    const splits = computeSplits(t.getPoints());
    expect(splits).toHaveLength(3);
    expect(splits[0]!.durationS).toBeGreaterThan(295);
    expect(splits[0]!.durationS).toBeLessThan(305);
    expect(splits[2]!.partial).toBe(true);
    expect(splits[2]!.distanceM).toBeGreaterThan(450);
    expect(splits[2]!.distanceM).toBeLessThan(550);
  });

  it("qualidade do GPS: searching → good → poor → lost", () => {
    const t = new ActivityTracker({ type: "run" });
    expect(t.quality(T0)).toBe("searching");
    t.push({ lat: -23.55, lng: -46.63, accuracy: 5, t: T0 });
    expect(t.quality(T0 + 1000)).toBe("good");
    t.push({ lat: -23.55, lng: -46.63, accuracy: 25, t: T0 + 2000 });
    expect(t.quality(T0 + 2500)).toBe("poor");
    expect(t.quality(T0 + 40_000)).toBe("lost");
  });

  it("serializa e restaura sem perder distância", () => {
    const t = new ActivityTracker({ type: "run" });
    straightTrack({ seconds: 60, speed: 3 }).forEach((f) => t.push(f));
    const d = t.distanceM;
    const r = ActivityTracker.restore(JSON.parse(JSON.stringify(t.serialize())));
    expect(r.distanceM).toBeCloseTo(d, 5);
  });
});

describe("elevação", () => {
  it("histerese ignora oscilações menores que o limiar", () => {
    const flat = [100, 101.5, 99.2, 100.8, 100.1, 99.5, 101.2];
    expect(gainLossWithHysteresis(flat, 3)).toEqual({ gain: 0, loss: 0 });
  });
  it("subida real é contabilizada", () => {
    const up = Array.from({ length: 51 }, (_, i) => 100 + i); // +50 m
    const { gain } = gainLossWithHysteresis(up, 3);
    expect(gain).toBeGreaterThan(46);
    expect(gain).toBeLessThanOrEqual(50);
  });
  it("terreno plano com ruído de altitude (σ=2 m) não gera ganho fantasma", () => {
    const pts = straightTrack({ seconds: 600, speed: 3, altFn: () => 760, altNoise: 2, seed: 11 });
    const e = computeElevation(pts.map((p) => ({ alt: p.alt ?? null, altAccuracy: p.altAccuracy ?? null })));
    expect(e.source).toBe("gps");
    expect(e.gainM!).toBeLessThan(12);
    // soma ingênua teria ~ 600 * 2,2 m ≈ 1300 m
    let naive = 0;
    for (let i = 1; i < pts.length; i++) naive += Math.max(0, pts[i]!.alt! - pts[i - 1]!.alt!);
    expect(naive).toBeGreaterThan(300);
  });
  it("subida de 40 m com ruído é medida dentro de ±20 %", () => {
    const pts = straightTrack({ seconds: 600, speed: 3, altFn: (s) => 760 + (40 * s) / 600, altNoise: 1.5, seed: 5 });
    const e = computeElevation(pts.map((p) => ({ alt: p.alt ?? null, altAccuracy: p.altAccuracy ?? null })));
    expect(e.gainM!).toBeGreaterThan(32);
    expect(e.gainM!).toBeLessThan(48);
    expect(e.minAltM!).toBeLessThan(e.maxAltM!);
    expect(e.currentAltM).not.toBeNull();
  });
  it("sem altitude e sem DEM: retorna null (não inventa 0)", () => {
    const e = computeElevation([{ alt: null, altAccuracy: null }, { alt: null, altAccuracy: null }]);
    expect(e.gainM).toBeNull();
    expect(e.source).toBe("none");
  });
  it("usa o modelo digital de elevação quando o GPS não tem altitude", () => {
    const pts = Array.from({ length: 20 }, () => ({ alt: null, altAccuracy: null }));
    const dem = Array.from({ length: 20 }, (_, i) => 800 + i);
    const e = computeElevation(pts, dem);
    expect(e.source).toBe("dem");
    expect(e.gainM!).toBeGreaterThan(10);
  });
  it("rejeita altitude do GPS com precisão ruim e cai para o DEM", () => {
    const pts = Array.from({ length: 20 }, (_, i) => ({ alt: 800 + (i % 2) * 20, altAccuracy: 40 }));
    const dem = Array.from({ length: 20 }, () => 800);
    expect(computeElevation(pts, dem).source).toBe("dem");
  });
});

describe("calorias (ACSM)", () => {
  it("corrida 10 km em 60 min, 70 kg ≈ 774 kcal brutas / 700 líquidas", () => {
    const r = estimateCalories({ type: "run", weightKg: 70, distanceM: 10_000, durationS: 3600, elevationGainM: 0 })!;
    expect(r.grossKcal).toBe(774);
    expect(r.netKcal).toBe(700);
    expect(r.model).toBe("acsm_running");
    expect(r.isEstimate).toBe(true);
  });
  it("caminhada 5 km em 60 min, 70 kg ≈ 249 kcal", () => {
    const r = estimateCalories({ type: "walk", weightKg: 70, distanceM: 5000, durationS: 3600, elevationGainM: 0 })!;
    expect(r.model).toBe("acsm_walking");
    expect(r.grossKcal).toBe(249);
  });
  it("subida aumenta o gasto", () => {
    const flat = estimateCalories({ type: "run", weightKg: 70, distanceM: 5000, durationS: 1800, elevationGainM: 0 })!;
    const hill = estimateCalories({ type: "run", weightKg: 70, distanceM: 5000, durationS: 1800, elevationGainM: 100 })!;
    expect(hill.grossKcal).toBeGreaterThan(flat.grossKcal);
  });
  it("esteira usa inclinação como grau", () => {
    const flat = estimateCalories({ type: "treadmill", weightKg: 80, distanceM: 5000, durationS: 1800, inclinePct: 0 })!;
    const inc = estimateCalories({ type: "treadmill", weightKg: 80, distanceM: 5000, durationS: 1800, inclinePct: 5 })!;
    expect(inc.netKcal).toBeGreaterThan(flat.netKcal * 1.2);
  });
  it("sem peso não estima", () => {
    expect(estimateCalories({ type: "run", weightKg: null, distanceM: 1000, durationS: 300 })).toBeNull();
  });
  it("sem elevação confiável avisa em notes", () => {
    const r = estimateCalories({ type: "run", weightKg: 70, distanceM: 1000, durationS: 300, elevationGainM: null })!;
    expect(r.notes.join(" ")).toMatch(/elevação/);
  });
  it("frequência cardíaca (Keytel) só com sexo, idade, peso e FC válidos", () => {
    expect(heartRateCalories({ avgHeartRate: 150, ageYears: 30, sex: "male", weightKg: 80, durationS: 1800 })).toBeGreaterThan(250);
    expect(heartRateCalories({ avgHeartRate: 150, ageYears: 30, sex: "unspecified", weightKg: 80, durationS: 1800 })).toBeNull();
    expect(heartRateCalories({ avgHeartRate: 60, ageYears: 30, sex: "male", weightKg: 80, durationS: 1800 })).toBeNull();
  });
  it("esteira: ritmo e velocidade", () => {
    const s = treadmillStats(5, 30)!;
    expect(s.paceSPerKm).toBe(360);
    expect(s.avgSpeedKmh).toBe(10);
    expect(treadmillStats(0, 30)).toBeNull();
  });
});
