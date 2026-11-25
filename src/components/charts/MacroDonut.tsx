"use client";

import { useEffect, useState } from "react";

export interface DonutSegment { label: string; value: number; color: string }

/** Rosca de macronutrientes (proteína/carbo/gordura) com centro escuro e segmentos animados — igual à referência. */
export function MacroDonut({ segments, size = 150, thickness = 30, center }: { segments: DonutSegment[]; size?: number; thickness?: number; center: React.ReactNode }) {
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  const r = (size - thickness) / 2, c = 2 * Math.PI * r;
  const [on, setOn] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(t); }, []);
  let acc = 0;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={segments.map((s) => `${s.label} ${Math.round(s.value)} g`).join(", ")}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / .08)" strokeWidth={thickness} />
        {total > 0 && segments.map((s) => {
          const len = (Math.max(0, s.value) / total) * c; const off = acc; acc += len;
          return <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={thickness} strokeDasharray={`${on ? Math.max(0, len - 1.5) : 0} ${c}`} strokeDashoffset={-off} style={{ transition: "stroke-dasharray 1s cubic-bezier(.2,.7,.2,1)" }} />;
        })}
      </svg>
      <div className="absolute grid place-items-center rounded-full bg-[#141414] text-center text-white" style={{ width: size - thickness * 2 - 6, height: size - thickness * 2 - 6 }}>{center}</div>
    </div>
  );
}
