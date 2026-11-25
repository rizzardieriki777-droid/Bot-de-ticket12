import { useEffect, useId, useLayoutEffect, useState, type ReactNode } from "react";

/* Gráficos próprios do ZENNVY em SVG: proporcionais ao volume de dados, sem eixos vazios.
   Valores `null` significam "sem registro" e nunca viram zero. */

/** Mede a largura do elemento via callback ref (funciona mesmo se o elemento só aparece depois que os dados chegam). */
function useWidth<T extends HTMLElement>(): [(el: T | null) => void, number] {
  const [el, setEl] = useState<T | null>(null); const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!el) return;
    setW(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([e]) => setW(e!.contentRect.width)); ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, w];
}

const fmtN = (v: number, d: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "").replace(" de ", " ");
function niceStep(span: number, target = 3) {
  const raw = span / target; const p = 10 ** Math.floor(Math.log10(raw)); const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

export interface DatedPoint { date: string; value: number }

/** Uma leitura só: em vez de um ponto solto num gráfico vazio, mostra onde ela está entre início e meta. */
function SingleReading({ value, start, goal, unit, decimals, color }: { value: number; start?: number | null; goal?: number | null; unit: string; decimals: number; color: string }) {
  // valores iguais viram um marcador só ("Início · Atual"), sem rótulos sobrepostos
  const marks = [{ k: "Início", v: start }, { k: "Atual", v: value }, { k: "Meta", v: goal }].filter((m): m is { k: string; v: number } => m.v != null)
    .reduce<{ k: string; v: number }[]>((acc, m) => { const same = acc.find((a) => Math.abs(a.v - m.v) < 1e-9); if (same) same.k = `${same.k} · ${m.k}`; else acc.push({ ...m }); return acc; }, []);
  const lo = Math.min(...marks.map((m) => m.v)), hi = Math.max(...marks.map((m) => m.v)); const span = hi - lo || 1;
  const pos = (v: number) => (marks.length < 2 || hi === lo ? 50 : ((v - lo) / span) * 100);
  return (
    <div className="pb-1 pt-2">
      <div className="relative h-14">
        <div className="zv-blade-bar absolute inset-x-0 top-6 h-1.5 bg-surface-3" />
        {marks.map((m) => (
          <div key={m.k} className={`absolute top-0 ${pos(m.v) < 18 ? "text-left [&>span]:ml-0" : pos(m.v) > 82 ? "-translate-x-full text-right [&>span]:mr-0" : "-translate-x-1/2 text-center"}`} style={{ left: `${pos(m.v) < 18 ? 0 : pos(m.v) > 82 ? 100 : pos(m.v)}%` }}>
            <p className={`tnum text-[11px] font-semibold ${m.k.includes("Atual") ? "text-fg" : "text-muted"}`}>{fmtN(m.v, decimals)}</p>
            <span className="mx-auto mt-1 block size-3 rounded-full border-2 border-[var(--zv-surface)]" style={{ background: m.k.includes("Atual") ? color : m.k === "Meta" ? "var(--d-energy)" : "var(--zv-faint)" }} />
            <p className="mt-1 whitespace-nowrap text-[10px] font-medium uppercase tracking-wider text-muted">{m.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-muted">Uma pesagem registrada ({unit}). A linha de tendência aparece a partir do segundo registro.</p>
    </div>
  );
}

/** Tendência com datas reais no eixo X e escala Y ajustada aos dados (e à meta, quando próxima). */
export function LineTrend({ points, goal, start, unit = "kg", decimals = 1, height = 176, color = "var(--d-body)", emptyText = "Sem registros neste período." }: {
  points: DatedPoint[]; goal?: number | null; start?: number | null; unit?: string; decimals?: number; height?: number; color?: string; emptyText?: string;
}) {
  const gid = useId().replace(/:/g, "");
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pts = [...points].sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length === 0) return <div className="grid h-24 place-items-center text-[13px] text-muted">{emptyText}</div>;
  if (pts.length === 1) return <SingleReading value={pts[0]!.value} start={start} goal={goal} unit={unit} decimals={decimals} color={color} />;

  const vals = pts.map((p) => p.value);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const dataSpan = Math.max(hi - lo, 0.5);
  const goalIn = goal != null && Math.abs(goal - (goal < lo ? lo : goal > hi ? hi : goal)) <= Math.max(2, dataSpan * 1.2);
  if (goalIn && goal != null) { lo = Math.min(lo, goal); hi = Math.max(hi, goal); }
  const minSpan = 2; if (hi - lo < minSpan) { const mid = (hi + lo) / 2; lo = mid - minSpan / 2; hi = mid + minSpan / 2; }
  const step = niceStep(hi - lo); const y0 = Math.floor((lo - step * 0.25) / step) * step, y1 = Math.ceil((hi + step * 0.25) / step) * step;
  const ticks: number[] = []; for (let v = y0; v <= y1 + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);

  const L = 34, R = 14, T = 18, B = 24; const W = Math.max(w, 200), H = height;
  const t = pts.map((p) => new Date(`${p.date}T12:00:00`).getTime()); const tMin = t[0]!, tMax = t.at(-1)!;
  const byTime = tMax > tMin;
  const x = (i: number) => L + (byTime ? (t[i]! - tMin) / (tMax - tMin) : i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts.length - 1).toFixed(1)} ${H - B} L${x(0).toFixed(1)} ${H - B} Z`;
  const last = pts.length - 1; const active = hover ?? last;
  const xLabels = [0, last]; if (pts.length >= 3) { const midX = (x(0) + x(last)) / 2; let mid = 1; pts.forEach((_, i) => { if (Math.abs(x(i) - midX) < Math.abs(x(mid) - midX)) mid = i; }); if (mid !== 0 && mid !== last && x(mid) - x(0) > 64 && x(last) - x(mid) > 64) xLabels.splice(1, 0, mid); }
  const pick = (cx: number) => { let best = 0, d = Infinity; pts.forEach((_, i) => { const dd = Math.abs(x(i) - cx); if (dd < d) { d = dd; best = i; } }); setHover(best); };
  const ax = x(active), ay = y(pts[active]!.value); const bubbleW = 74; const bx = Math.min(Math.max(ax - bubbleW / 2, L - 6), W - R - bubbleW + 6);

  return (
    <div ref={ref} className="relative select-none" style={{ height }} role="img" aria-label={`Tendência: ${pts.length} registros, de ${fmtN(vals[0]!, decimals)} a ${fmtN(vals.at(-1)!, decimals)} ${unit}`}>
      {w > 0 && (
        <svg width={W} height={H} className="touch-pan-y overflow-visible" onPointerMove={(e) => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setHover(null)} onPointerDown={(e) => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)}>
          <defs><linearGradient id={`g${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
          {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--zv-border-strong)" strokeDasharray="2 5" /><text x={L - 8} y={y(v) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--zv-faint)" className="tnum">{fmtN(v, step < 1 ? 1 : 0)}</text></g>)}
          {goalIn && goal != null && <g><line x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} stroke="var(--d-energy)" strokeWidth="1.2" strokeDasharray="5 4" /><text x={W - R} y={y(goal) - 6} textAnchor="end" fontSize="10.5" fontWeight="600" fill="var(--zv-accent-text)">Meta {fmtN(goal, decimals)}</text></g>}
          <path d={area} fill={`url(#g${gid})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
          {pts.length <= 30 && pts.map((p, i) => i !== active && <circle key={p.date + i} cx={x(i)} cy={y(p.value)} r="2.6" fill="var(--zv-surface)" stroke={color} strokeWidth="1.6" />)}
          <line x1={ax} x2={ax} y1={T - 4} y2={H - B} stroke={color} strokeOpacity=".35" />
          <circle cx={ax} cy={ay} r="9" fill={color} fillOpacity=".18" /><circle cx={ax} cy={ay} r="4.5" fill={color} stroke="var(--zv-surface)" strokeWidth="2" />
          {xLabels.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"} fontSize="10.5" fill="var(--zv-muted)">{fmtDate(pts[i]!.date)}</text>)}
        </svg>
      )}
      {w > 0 && (
        <div className="pointer-events-none absolute rounded-[10px] bg-fg px-2 py-1 text-center text-bg shadow-lg" style={{ left: bx, top: Math.max(0, ay - 46), width: bubbleW }}>
          <p className="t-num text-[13px]">{fmtN(pts[active]!.value, decimals)}<span className="ml-0.5 text-[10px] font-medium opacity-70">{unit}</span></p>
          <p className="text-[9.5px] opacity-70">{fmtDate(pts[active]!.date)}</p>
        </div>
      )}
      {!goalIn && goal != null && w > 0 && (
        <span className="absolute right-0 top-0 rounded-md bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-semibold text-accent">Meta {fmtN(goal, decimals)} {goal < lo ? "↓" : "↑"}</span>
      )}
    </div>
  );
}

export interface BarDatum { label: string; value: number | null; highlight?: boolean }

/** Barras diárias. Dia sem registro = marca tracejada (não é zero). Meta em linha pontilhada. */
export function Bars({ data, goal, unit, decimals = 0, height = 132, color = "var(--d-energy)", showValues = "highlight" }: { data: BarDatum[]; goal?: number | null; unit: string; decimals?: number; height?: number; color?: string; showValues?: "highlight" | "all" | "none" }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const has = data.some((d) => d.value != null && d.value > 0);
  const max = Math.max(...data.map((d) => d.value ?? 0), goal ?? 0, 1) * 1.12;
  const T = 16, B = 22, H = height, W = Math.max(w, 160); const slot = W / data.length; const bw = Math.min(22, slot * 0.52);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  return (
    <div ref={ref} style={{ height }} className="relative" role="img" aria-label={`Barras em ${unit}: ${data.map((d) => `${d.label} ${d.value ?? "sem registro"}`).join(", ")}`}>
      {w > 0 && (
        <svg width={W} height={H} className="overflow-visible">
          <line x1="0" x2={W} y1={H - B} y2={H - B} stroke="var(--zv-border-strong)" />
          {goal ? <g><line x1="0" x2={W} y1={y(goal)} y2={y(goal)} stroke="var(--zv-muted)" strokeOpacity=".7" strokeDasharray="3 4" /><text x={W} y={y(goal) - 5} textAnchor="end" fontSize="10" fill="var(--zv-muted)" className="tnum">meta {fmtN(goal, decimals)}</text></g> : null}
          {data.map((d, i) => {
            const cx = slot * i + slot / 2; const v = d.value;
            return (
              <g key={i}>
                {v == null ? <line x1={cx - bw / 2} x2={cx + bw / 2} y1={H - B - 3} y2={H - B - 3} stroke="var(--zv-faint)" strokeDasharray="2 3" />
                  : v > 0 ? <path d={`M${cx - bw / 2} ${H - B} L${cx - bw / 2} ${y(v) + 5} Q${cx - bw / 2} ${y(v)} ${cx - bw / 2 + 5} ${y(v)} L${cx + bw / 2 - 5} ${y(v)} Q${cx + bw / 2} ${y(v)} ${cx + bw / 2} ${y(v) + 5} L${cx + bw / 2} ${H - B} Z`} fill={color} fillOpacity={d.highlight || showValues === "all" || !data.some((x) => x.highlight) ? 1 : 0.5} style={{ transformOrigin: `${cx}px ${H - B}px`, animation: `zv-grow-y .7s ${i * 0.04}s cubic-bezier(.2,.7,.2,1) both` }} />
                  : null}
                {v != null && v > 0 && (showValues === "all" || (showValues === "highlight" && d.highlight)) && <text x={cx} y={y(v) - 5} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--zv-text)" className="tnum">{fmtN(v, decimals)}</text>}
                <text x={cx} y={H - 6} textAnchor="middle" fontSize="10.5" fontWeight={d.highlight ? 700 : 400} fill={d.highlight ? "var(--zv-text)" : "var(--zv-muted)"}>{d.label}</text>
              </g>
            );
          })}
        </svg>
      )}
      {!has && w > 0 && <p className="absolute inset-x-0 top-[38%] text-center text-[12px] text-muted">Sem registros nestes dias.</p>}
    </div>
  );
}

/** Minilinha para cartões (medidas, peso). */
export function Spark({ values, color = "var(--d-body)", width = 64, height = 22 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return <svg width={width} height={height} aria-hidden><line x1="0" x2={width} y1={height / 2} y2={height / 2} stroke="var(--zv-border-strong)" strokeDasharray="2 4" /></svg>;
  const lo = Math.min(...values), hi = Math.max(...values), s = hi - lo || 1;
  const p = values.map((v, i) => `${(i / (values.length - 1)) * (width - 4) + 2},${height - 3 - ((v - lo) / s) * (height - 6)}`);
  const lx = width - 2, ly = Number(p.at(-1)!.split(",")[1]);
  return <svg width={width} height={height} aria-hidden><polyline points={p.join(" ")} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /><circle cx={lx} cy={ly} r="2.4" fill={color} /></svg>;
}

/** Legenda compacta. */
export function Legend({ items }: { items: { label: ReactNode; color: string; dashed?: boolean }[] }) {
  return <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">{items.map((i, k) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-[3px] w-3 rounded-full" style={{ background: i.dashed ? `repeating-linear-gradient(90deg, ${i.color} 0 3px, transparent 3px 5px)` : i.color }} />{i.label}</span>)}</div>;
}

export function useMounted() { const [m, setM] = useState(false); useEffect(() => setM(true), []); return m; }
