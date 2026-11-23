import { describe, expect, it, vi } from "vitest";
import { fetchDemElevations } from "./dem";
import { haversine } from "./geo";
import { packRoute, summarize, unpackRoute } from "./summary";
import type { TrackPoint } from "./types";

function track(n: number, mps: number, alt: (i: number) => number | null = () => null): TrackPoint[] {
  return Array.from({ length: n }, (_, i) => ({ lat: -23.55 + (mps * i) / 111_195, lng: -46.63, alt: alt(i), altAccuracy: 5, t: i * 1000, at: i * 1000, d: mps * i, accuracy: 5 }));
}

describe("summarize", () => {
  it("5 km a 5:00/km, 70 kg: ritmo, velocidade, melhor split e calorias", () => {
    const pts = track(1501, 1000 / 300);
    const s = summarize({ points: pts, type: "run", durationS: 1500, weightKg: 70 });
    expect(s.distanceM).toBeCloseTo(5000, -1);
    expect(Math.round(s.avgPaceSPerKm!)).toBe(300);
    expect(s.avgSpeedKmh).toBeCloseTo(12, 1);
    expect(s.splits.filter((x) => !x.partial)).toHaveLength(5);
    expect(Math.round(s.bestPaceSPerKm!)).toBe(300);
    expect(s.calories!.grossKcal).toBeGreaterThan(300);
    expect(s.calories!.isEstimate).toBe(true);
  });
  it("sem peso → sem calorias; sem altitude → elevação nula (não zero)", () => {
    const s = summarize({ points: track(100, 3), type: "walk", durationS: 100, weightKg: null });
    expect(s.calories).toBeNull();
    expect(s.elevation.gainM).toBeNull();
  });
  it("rota empacotada e reconstruída preserva a distância (<0,5%)", () => {
    const pts = track(600, 3, (i) => 760 + i * 0.05);
    const back = unpackRoute(packRoute(pts), haversine);
    expect(Math.abs(back[back.length - 1]!.d - pts[pts.length - 1]!.d) / pts[pts.length - 1]!.d).toBeLessThan(0.005);
  });
});

describe("fetchDemElevations", () => {
  it("amostra, agrupa em requisições de ≤100 e interpola", async () => {
    const pts = track(1000, 3);
    const calls: number[] = [];
    const fake = vi.fn(async (url: string) => {
      const n = new URL(url).searchParams.get("latitude")!.split(",").length;
      calls.push(n);
      return { ok: true, json: async () => ({ elevation: Array.from({ length: n }, (_, i) => 100 + i) }) } as Response;
    });
    const dem = await fetchDemElevations(pts, fake as unknown as typeof fetch);
    expect(dem).toHaveLength(1000);
    expect(calls.every((c) => c <= 100)).toBe(true);
    expect(dem!.every((x) => x != null)).toBe(true);
  });
  it("falha de rede → null", async () => {
    expect(await fetchDemElevations(track(10, 3), (async () => ({ ok: false }) as Response) as unknown as typeof fetch)).toBeNull();
  });
});
