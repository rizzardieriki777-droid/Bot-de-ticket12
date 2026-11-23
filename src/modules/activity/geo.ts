const R = 6_371_008.8; // raio médio da Terra (m), IUGG
const toRad = (d: number) => (d * Math.PI) / 180;

export interface LatLng { lat: number; lng: number }

/** Distância geodésica aproximada (fórmula de haversine) em metros. */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0); // "null island": quase sempre um fix inválido
}

/**
 * Filtro de Kalman 1‑D aplicado a latitude e longitude (variância em m²).
 * Funde a posição anterior prevista com a nova leitura, ponderando pela precisão informada.
 */
export class LatLngKalman {
  private lat = 0;
  private lng = 0;
  private variance = -1; // m²; <0 = não inicializado
  private lastT = 0;

  constructor(private readonly processNoiseMps = 3) {}

  reset() { this.variance = -1; }

  process(lat: number, lng: number, accuracyM: number, tMs: number): LatLng {
    const acc = Math.max(accuracyM, 1);
    if (this.variance < 0) {
      this.lat = lat; this.lng = lng; this.variance = acc * acc; this.lastT = tMs;
      return { lat, lng };
    }
    const dt = Math.max(0, tMs - this.lastT) / 1000;
    this.variance += dt * this.processNoiseMps * this.processNoiseMps;
    this.lastT = tMs;
    const k = this.variance / (this.variance + acc * acc);
    this.lat += k * (lat - this.lat);
    this.lng += k * (lng - this.lng);
    this.variance = (1 - k) * this.variance;
    return { lat: this.lat, lng: this.lng };
  }
}

/** Pace em s/km a partir de m/s; null se parado. */
export function paceFromSpeed(mps: number): number | null {
  return mps > 0.1 ? 1000 / mps : null;
}

export function formatPace(secPerKm: number | null | undefined): string {
  if (secPerKm == null || !Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3599) return "--:--";
  const s = Math.round(secPerKm);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function formatKm(meters: number, digits = 2): string {
  return (meters / 1000).toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
