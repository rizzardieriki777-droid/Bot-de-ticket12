"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LMap, Polyline, CircleMarker } from "leaflet";
import { publicEnv } from "@/lib/env";

export interface MapPoint { lat: number; lng: number }

/** Mapa interativo (Leaflet + tiles configuráveis). Desenha o trajeto e acompanha a posição atual. */
export default function RouteMap({ points, follow = false, height = 280, showStartEnd = false, light = false }: { points: MapPoint[]; follow?: boolean; height?: number; showStartEnd?: boolean; light?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const state = useRef<{ map: LMap; line: Polyline; head: CircleMarker; L: typeof import("leaflet"); fitted: boolean; extra: CircleMarker[] } | null>(null);
  const latest = useRef({ points, follow, showStartEnd });

  const draw = () => {
    const s = state.current; if (!s) return;
    const { points: pts, follow: f, showStartEnd: se } = latest.current;
    const ll = pts.map((p) => [p.lat, p.lng] as [number, number]);
    s.line.setLatLngs(ll);
    s.extra.forEach((m) => m.remove()); s.extra = [];
    const last = ll[ll.length - 1];
    if (last) { s.head.setLatLng(last); s.head.addTo(s.map); }
    if (se && ll.length > 1) {
      s.extra.push(s.L.circleMarker(ll[0]!, { radius: 7, color: "#0a0a0a", weight: 3, fillColor: "#16794c", fillOpacity: 1 }).addTo(s.map));
      s.extra.push(s.L.circleMarker(ll[ll.length - 1]!, { radius: 7, color: "#0a0a0a", weight: 3, fillColor: "#d92d20", fillOpacity: 1 }).addTo(s.map));
    }
    if (f && last) s.map.setView(last, Math.max(s.map.getZoom(), 17), { animate: true });
    else if (!f && ll.length > 1 && !s.fitted) { s.map.fitBounds(s.line.getBounds(), { padding: [24, 24] }); s.fitted = true; }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current || state.current) return;
      const first = latest.current.points[0];
      const map = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(first ? [first.lat, first.lng] : [-14.2, -51.9], first ? 16 : 4);
      L.tileLayer(publicEnv.mapTileUrl, { attribution: publicEnv.mapAttribution, maxZoom: 19 }).addTo(map);
      const line = L.polyline([], { color: "#f2f52d", weight: 6, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(map);
      L.polyline([], { color: "#000", weight: 10, opacity: 0.45 }).addTo(map).bringToBack();
      const head = L.circleMarker([0, 0], { radius: 8, color: "#0a0a0a", weight: 3, fillColor: "#ffffff", fillOpacity: 1 });
      state.current = { map, line, head, L, fitted: false, extra: [] };
      draw();
      setTimeout(() => map.invalidateSize(), 100);
    })();
    return () => { cancelled = true; state.current?.map.remove(); state.current = null; };
  }, []);

  useEffect(() => { latest.current = { points, follow, showStartEnd }; draw(); }, [points, follow, showStartEnd]);

  return <div ref={el} style={{ height }} className={`w-full overflow-hidden rounded-[24px] ${light ? "map-light" : ""}`} role="application" aria-label="Mapa do percurso" />;
}
