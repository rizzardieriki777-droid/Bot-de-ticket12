"use client";

import { useEffect, useRef, useState } from "react";

/** Número que "rola" até o valor (ease-out). Respeita prefers-reduced-motion. */
export function CountUp({ value, decimals = 0, duration = 900, locale = "pt-BR" }: { value: number; decimals?: number; duration?: number; locale?: string }) {
  const [n, setN] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from.current === value) { from.current = value; const t = requestAnimationFrame(() => setN(value)); return () => cancelAnimationFrame(t); }
    const start = performance.now(), a = from.current; let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - start) / duration); const e = 1 - Math.pow(1 - k, 3); setN(a + (value - a) * e); if (k < 1) raf = requestAnimationFrame(tick); else from.current = value; };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{n.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}
