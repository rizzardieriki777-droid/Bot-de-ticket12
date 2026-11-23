/**
 * Modelo digital de elevação (Copernicus DEM 90 m) via Open-Meteo, como fonte COMPLEMENTAR.
 * Resolução de ~90 m: bom para o perfil geral do percurso, não para microrrelevo.
 */
const ENDPOINT = "https://api.open-meteo.com/v1/elevation";
const MAX_PER_REQUEST = 100;
const MAX_SAMPLES = 300;

export async function fetchDemElevations(points: readonly { lat: number; lng: number }[], fetchImpl: typeof fetch = fetch): Promise<(number | null)[] | null> {
  if (points.length < 2) return null;
  // amostra uniformemente (máx. 300 pontos) e interpola entre amostras
  const step = Math.max(1, Math.ceil(points.length / MAX_SAMPLES));
  const idx: number[] = [];
  for (let i = 0; i < points.length; i += step) idx.push(i);
  if (idx[idx.length - 1] !== points.length - 1) idx.push(points.length - 1);

  const samples: number[] = [];
  for (let i = 0; i < idx.length; i += MAX_PER_REQUEST) {
    const chunk = idx.slice(i, i + MAX_PER_REQUEST).map((k) => points[k]!);
    const url = `${ENDPOINT}?latitude=${chunk.map((p) => p.lat.toFixed(5)).join(",")}&longitude=${chunk.map((p) => p.lng.toFixed(5)).join(",")}`;
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" } as RequestInit);
    if (!res.ok) return null;
    const json = (await res.json()) as { elevation?: number[] };
    if (!json.elevation || json.elevation.length !== chunk.length) return null;
    samples.push(...json.elevation);
  }
  // interpolação linear entre amostras
  const out: (number | null)[] = new Array(points.length).fill(null);
  for (let s = 0; s < idx.length - 1; s++) {
    const a = idx[s]!, b = idx[s + 1]!;
    for (let k = a; k <= b; k++) out[k] = samples[s]! + ((samples[s + 1]! - samples[s]!) * (k - a)) / Math.max(1, b - a);
  }
  return out;
}
