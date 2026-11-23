const FRACTIONS: Record<string, string> = { "0.25": "1/4", "0.5": "1/2", "0.75": "3/4", "0.33": "1/3", "0.67": "2/3" };

function parseLeading(s: string): { value: number; rest: string } | null {
  const m = s.match(/^\s*(?:(\d+)\s+)?(\d+)\/(\d+)\s*(.*)$/) ;
  if (m) return { value: Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]), rest: m[4]! };
  const d = s.match(/^\s*(\d+(?:[.,]\d+)?)\s*(.*)$/);
  return d ? { value: Number(d[1]!.replace(",", ".")), rest: d[2]! } : null;
}

function fmt(n: number): string {
  const whole = Math.floor(n + 1e-9);
  const frac = Math.round((n - whole) * 100) / 100;
  if (frac < 0.05) return String(whole);
  if (frac > 0.95) return String(whole + 1);
  const f = FRACTIONS[String(frac)];
  if (f) return whole ? `${whole} ${f}` : f;
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

/** Escala uma medida caseira que começa com número ("2 colheres de sopa", "1/2 copo"). Sem número: devolve o original. */
export function scaleHousehold(text: string | null, factor: number): string | null {
  if (!text) return null;
  if (Math.abs(factor - 1) < 1e-9) return text;
  const p = parseLeading(text);
  if (!p) return text;
  const v = p.value * factor;
  const plural = v > 1 && /^(colher|xícara|copo|unidade|fatia|pote|lata|pitada|dente|folha)\b/i.test(p.rest) && !/^\S+s\b/.test(p.rest);
  const rest = plural ? p.rest.replace(/^(\S+)/, "$1s").replace(/^colhers/, "colheres") : p.rest;
  return `${fmt(v)} ${rest}`.trim();
}
