export type ActivityType = "run" | "walk" | "treadmill";

/** Leitura bruta do GPS (formato do navegador / plugin nativo). */
export interface RawFix {
  lat: number;
  lng: number;
  /** metros acima do nível do mar, quando o dispositivo informa */
  alt?: number | null;
  /** precisão horizontal (raio de 68%) em metros */
  accuracy: number;
  altAccuracy?: number | null;
  /** epoch ms */
  t: number;
  /** m/s informado pelo dispositivo, se houver */
  speed?: number | null;
}

/** Ponto aceito e suavizado. */
export interface TrackPoint {
  lat: number;
  lng: number;
  alt: number | null;
  altAccuracy: number | null;
  /** epoch ms */
  t: number;
  /** tempo ativo (sem pausas) desde o início, em ms */
  at: number;
  /** distância acumulada em metros */
  d: number;
  accuracy: number;
}

export type RejectReason =
  | "invalid_coordinates"
  | "low_accuracy"
  | "out_of_order"
  | "impossible_jump"
  | "stationary_jitter"
  | "paused";

export type GpsQuality = "searching" | "good" | "fair" | "poor" | "lost";

export interface Split {
  km: number;
  /** metros cobertos (1000 exceto o último parcial) */
  distanceM: number;
  durationS: number;
  paceSPerKm: number;
  elevationGainM: number | null;
  partial: boolean;
}

export interface ElevationResult {
  gainM: number | null;
  lossM: number | null;
  minAltM: number | null;
  maxAltM: number | null;
  currentAltM: number | null;
  source: "gps" | "dem" | "none";
  /** série suavizada usada no cálculo */
  smoothed: (number | null)[];
}

export interface LiveSnapshot {
  distanceM: number;
  movingMs: number;
  avgPaceSPerKm: number | null;
  currentPaceSPerKm: number | null;
  avgSpeedKmh: number | null;
  currentSpeedKmh: number | null;
  bestPaceSPerKm: number | null;
  elevation: ElevationResult;
  splits: Split[];
  quality: GpsQuality;
  lastAccuracyM: number | null;
  pointCount: number;
  rejected: Record<RejectReason, number>;
  paused: boolean;
}
