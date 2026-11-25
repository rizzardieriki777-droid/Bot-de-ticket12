"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useId } from "react";

export interface TrendPoint { label: string; value: number | null }

/** Série real. Pontos `null` = sem registro (a linha apresenta lacuna, nunca zero inventado). */
export function TrendChart({ data, kind = "line", unit, goal, height = 180, decimals = 0, domainPadding = false, accent = "var(--zv-chart)" }: {
  data: TrendPoint[]; kind?: "line" | "bar"; unit: string; goal?: number | null; height?: number; decimals?: number; domainPadding?: boolean; accent?: string;
}) {
  const gid = useId().replace(/:/g, "");
  const has = data.some((d) => d.value != null);
  if (!has) return <div className="grid place-items-center text-sm text-muted" style={{ height }}>Sem registros neste período.</div>;
  const color = accent;
  const common = { data, margin: { top: 8, right: 8, left: 0, bottom: 0 } };
  const axis = { tick: { fill: "var(--zv-muted)", fontSize: 11 }, axisLine: false, tickLine: false } as const;
  const fmt = (v: unknown) => (typeof v === "number" ? v.toLocaleString("pt-BR", { maximumFractionDigits: decimals }) : "—");
  const tip = (
    <Tooltip
      cursor={{ fill: "var(--zv-surface-2)" }}
      contentStyle={{ background: "var(--zv-surface-2)", border: "none", borderRadius: 14, fontSize: 12, color: "var(--zv-text)" }}
      labelStyle={{ color: "var(--zv-muted)" }}
      formatter={(v) => [`${fmt(v)} ${unit}`, ""]}
      separator=""
    />
  );
  return (
    <div style={{ height }} role="img" aria-label={`Gráfico em ${unit}`}>
      <ResponsiveContainer width="100%" height="100%">
        {kind === "bar" ? (
          <BarChart {...common}>
            <CartesianGrid stroke="var(--zv-border)" vertical={false} />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
            <YAxis {...axis} width={42} />
            {tip}
            {goal ? <ReferenceLine y={goal} stroke="var(--zv-muted)" strokeDasharray="4 4" /> : null}
            <defs><linearGradient id={`b${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} /><stop offset="100%" stopColor={color} stopOpacity={0.35} /></linearGradient></defs>
            <Bar dataKey="value" fill={`url(#b${gid})`} radius={[8, 8, 2, 2]} maxBarSize={22} animationDuration={900} />
          </BarChart>
        ) : (
          <AreaChart {...common}>
            <defs><linearGradient id={`a${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.4} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="var(--zv-border)" vertical={false} strokeDasharray="3 5" />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
            <YAxis {...axis} width={42} domain={domainPadding ? ["dataMin - 1", "dataMax + 1"] : undefined} />
            {tip}
            {goal ? <ReferenceLine y={goal} stroke="var(--zv-muted)" strokeDasharray="4 4" /> : null}
            <Area type="monotone" dataKey="value" stroke={color} strokeWidth={3} fill={`url(#a${gid})`} dot={{ r: 3, fill: color, strokeWidth: 0 }} connectNulls activeDot={{ r: 6 }} animationDuration={1000} />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
