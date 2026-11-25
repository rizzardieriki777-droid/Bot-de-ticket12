import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Barra-lâmina: trilho e preenchimento com as pontas inclinadas do símbolo Z. */
export function ProgressBar({ value, max, className, label, accent, thick }: { value: number; max: number; className?: string; label?: string; accent?: string; thick?: boolean }) {
  const pct = max > 0 ? clamp01(value / max) * 100 : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)} className={clsx("zv-blade-bar w-full overflow-hidden bg-surface-3", thick ? "h-2.5" : "h-1.5", className)}>
      <div className="zv-grow zv-blade-fill h-full" style={{ width: `${pct}%`, background: accent ?? "var(--d-energy)" }} />
    </div>
  );
}

/** Medidor segmentado em lâminas (ex.: copos de água). `n` segmentos; preenche proporcionalmente. */
export function BladeMeter({ value, max, n = 8, accent = "var(--d-water)", label, className }: { value: number; max: number; n?: number; accent?: string; label?: string; className?: string }) {
  const filled = max > 0 ? clamp01(value / max) * n : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)} className={clsx("flex gap-[5px]", className)}>
      {Array.from({ length: n }, (_, i) => {
        const f = clamp01(filled - i);
        return (
          <span key={i} className="zv-blade relative h-full flex-1 overflow-hidden bg-surface-3">
            <span className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-out" style={{ width: `${f * 100}%`, background: accent, transitionDelay: `${i * 40}ms` }} />
          </span>
        );
      })}
    </div>
  );
}

/** Medidor em arco (270°) com marcações — o anel de energia do painel. */
export function Gauge({ value, max, size = 196, stroke = 12, accent = "var(--d-energy)", over = "var(--zv-pink)", children, label }: { value: number; max: number; size?: number; stroke?: number; accent?: string; over?: string; children?: ReactNode; label?: string }) {
  const pct = max > 0 ? value / max : 0;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(clamp01(pct))); return () => cancelAnimationFrame(t); }, [pct]);
  const r = (size - stroke) / 2 - 8, cx = size / 2, cy = size / 2;
  const sweep = 270, start = 135; // abre embaixo
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)] as const;
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const len = (2 * Math.PI * r * sweep) / 360;
  const ticks = Array.from({ length: 28 }, (_, i) => start + (sweep * i) / 27);
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(pct * 100)}%`}>
      <svg width={size} height={size} aria-hidden>
        {ticks.map((a, i) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); const r1 = r + stroke / 2 + 4, r2 = r1 + (i % 9 === 0 ? 5 : 3); return <line key={i} x1={cx + r1 * c} y1={cy + r1 * s} x2={cx + r2 * c} y2={cy + r2 * s} stroke="var(--zv-faint)" strokeOpacity={i % 9 === 0 ? 0.9 : 0.45} strokeWidth={1.2} strokeLinecap="round" />; })}
        <path d={arc(start, start + sweep)} fill="none" stroke="var(--zv-surface-3)" strokeWidth={stroke} strokeLinecap="round" />
        <path d={arc(start, start + sweep)} fill="none" stroke={pct > 1 ? over : accent} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - shown)} style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.7,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Anel compacto (atividades, metas). */
export function ProgressRing({ value, max, size = 64, stroke = 6, children, label, accent = "var(--d-energy)" }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode; label?: string; accent?: string | [string, string] }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const pct = max > 0 ? clamp01(value / max) : 0;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(pct)); return () => cancelAnimationFrame(t); }, [pct]);
  const color = Array.isArray(accent) ? accent[0] : accent;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(pct * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--zv-surface-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - shown)} style={{ transition: "stroke-dashoffset 1s cubic-bezier(.2,.7,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Linha de macronutriente: nome, gramas/meta e barra-lâmina. */
export function MacroLine({ label, grams, goal, color }: { label: string; grams: number; goal?: number | null; color: string }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
        <span className="font-medium">{label}</span>
        <span className="tnum text-muted"><b className="font-semibold text-fg">{Math.round(grams)}</b>{goal ? ` / ${Math.round(goal)} g` : " g"}</span>
      </div>
      {goal && goal > 0 ? <ProgressBar value={grams} max={goal} accent={color} label={label} /> : <div className="zv-blade-bar h-1.5 bg-surface-3" aria-hidden />}
    </div>
  );
}
