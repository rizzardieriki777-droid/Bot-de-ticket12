"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface TrendPoint { label: string; value: number | null }

/** Série real. Pontos `null` = sem registro (a linha apresenta lacuna, nunca zero inventado). */
export function TrendChart({ data, kind = "line", unit, goal, height = 180, decimals = 0, domainPadding = false }: {
  data: TrendPoint[]; kind?: "line" | "bar"; unit: string; goal?: number | null; height?: number; decimals?: number; domainPadding?: boolean;
}) {
  const has = data.some((d) => d.value != null);
  if (!has) return <div className="grid place-items-center text-sm text-muted" style={{ height }}>Sem registros neste período.</div>;
  const color = "var(--zv-accent-text)";
  const common = { data, margin: { top: 8, right: 8, left: -18, bottom: 0 } };
  const axis = { tick: { fill: "var(--zv-muted)", fontSize: 11 }, axisLine: false, tickLine: false } as const;
  const fmt = (v: unknown) => (typeof v === "number" ? v.toLocaleString("pt-BR", { maximumFractionDigits: decimals }) : "—");
  const tip = (
    <Tooltip
      cursor={{ fill: "var(--zv-surface-2)" }}
      contentStyle={{ background: "var(--zv-surface)", border: "1px solid var(--zv-border)", borderRadius: 12, fontSize: 12 }}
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
            <YAxis {...axis} width={44} />
            {tip}
            {goal ? <ReferenceLine y={goal} stroke="var(--zv-muted)" strokeDasharray="4 4" /> : null}
            <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} maxBarSize={22} />
          </BarChart>
        ) : (
          <LineChart {...common}>
            <CartesianGrid stroke="var(--zv-border)" vertical={false} />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
            <YAxis {...axis} width={44} domain={domainPadding ? ["dataMin - 1", "dataMax + 1"] : undefined} />
            {tip}
            {goal ? <ReferenceLine y={goal} stroke="var(--zv-muted)" strokeDasharray="4 4" /> : null}
            <Line type="monotone" dataKey="value" stroke={color} strokeWidth={3} dot={{ r: 3, fill: color }} connectNulls activeDot={{ r: 5 }} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
