"use client";

import clsx from "clsx";
import { useEffect, useId, useState } from "react";

/** Barra com preenchimento animado. `accent` = variável CSS (ex.: "var(--c-food)"); sem ela usa o gradiente da marca. */
export function ProgressBar({ value, max, className, label, accent }: { value: number; max: number; className?: string; label?: string; accent?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)} className={clsx("h-2 w-full overflow-hidden rounded-full bg-surface-2", className)}>
      <div className={clsx("zv-grow h-full rounded-full", !accent && "bg-brand")} style={{ width: `${pct}%`, background: accent }} />
    </div>
  );
}

/** Anel de progresso com gradiente e animação de entrada (stroke parte de vazio). */
export function ProgressRing({ value, max, size = 112, stroke = 10, children, label, accent }: { value: number; max: number; size?: number; stroke?: number; children?: React.ReactNode; label?: string; accent?: [string, string] }) {
  const id = useId();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(pct)); return () => cancelAnimationFrame(t); }, [pct]);
  const [a, b] = accent ?? ["#5b5bf6", "#d946ef"];
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(pct * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={a} /><stop offset="100%" stopColor={b} /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--zv-surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - shown)} style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.7,.2,1)", filter: `drop-shadow(0 0 6px ${b}66)` }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
