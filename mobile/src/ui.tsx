import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";

/** Mapeia receitas → imagens hospedadas em /img (créditos em img/credits.json). */
export const RECIPE_IMG: Record<string, string> = {
  "shake-de-chocolate-com-pasta-de-amendoim": "shake", "overnight-oats-com-iogurte-e-granola": "oats", "mingau-de-aveia-com-chocolate": "porridge",
  "panqueca-de-aveia-e-ovo-com-pasta-de-amendoim": "pancake", "tapioca-recheada-com-atum-e-requeijao": "tapioca", "pasta-cremosa-de-atum": "tuna",
  "omelete-cremosa-de-requeijao": "omelette", "vitamina-cremosa-de-amendoa-e-cacau": "cocoa",
};

export interface Credit { title: string; artist: string; license: string; page: string }
let creditsP: Promise<Record<string, Credit>> | null = null;
export const loadCredits = (): Promise<Record<string, Credit>> => (creditsP ??= fetch("./img/credits.json").then((r) => (r.ok ? (r.json() as Promise<Record<string, Credit>>) : {})).catch(() => ({})));
export function useCredit(keys: string[]) {
  const [c, setC] = useState<Credit | null>(null); const k = keys.join("|");
  useEffect(() => { let on = true; void loadCredits().then((m) => { if (on) setC(k.split("|").map((x) => m[x]).find(Boolean) ?? null); }); return () => { on = false; }; }, [k]);
  return c;
}

/** Foto hospedada com fallback (nunca mostra imagem quebrada). */
export function Photo({ name, alt = "", className, tint = "from-white/10 to-white/0", eager = false }: { name: string | string[]; alt?: string; className?: string; tint?: string; eager?: boolean }) {
  const names = Array.isArray(name) ? name : [name];
  const [idx, setIdx] = useState(0); const [loaded, setLoaded] = useState(false);
  const ok = idx < names.length;
  return (
    <div className={clsx("overflow-hidden bg-gradient-to-br", tint, !/\b(absolute|fixed)\b/.test(className ?? "") && "relative", className)}>
      {!loaded && ok && <div className="zv-skeleton absolute inset-0" aria-hidden />}
      {ok && <img key={names[idx]} src={`./img/${names[idx]}.webp`} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setIdx((i) => i + 1); }} className={clsx("absolute inset-0 size-full object-cover transition duration-700", loaded ? "opacity-100" : "opacity-0")} />}
    </div>
  );
}

/** Imagem remota (produto do catálogo) com fallback silencioso. */
export function ProductImg({ src, className }: { src: string | null | undefined; className?: string }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return null;
  return <img src={src} alt="" loading="lazy" onError={() => setBad(true)} className={className} />;
}

/** Cartão-foto (receitas): foto cheia com gradiente escuro por baixo do texto. */
export function PhotoCard({ name, children, className, tint }: { name: string | string[]; children: ReactNode; className?: string; tint?: string }) {
  return (
    <div className={clsx("group relative isolate overflow-hidden rounded-[20px] zv-press", className)}>
      <Photo name={name} tint={tint ?? "from-[#c9a9f5]/30 to-[#dfff79]/20"} className="absolute inset-0 -z-10 transition duration-700 group-hover:scale-105" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/40 to-black/0" aria-hidden />
      <div className="relative flex h-full flex-col justify-end p-5 text-white">{children}</div>
    </div>
  );
}

/** Ícone em poço quadrado (12 px de raio). `tone` só colore quando há significado. */
export function IconTile({ icon: Icon, size = 40, tone = "dark" }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>; size?: number; tone?: "dark" | "lime" | "lav" | "pink" }) {
  const bg = tone === "lime" ? "var(--zv-lime)" : tone === "lav" ? "var(--zv-lav)" : tone === "pink" ? "var(--zv-pink)" : "var(--zv-surface-2)";
  return <span className="grid shrink-0 place-items-center rounded-[12px]" style={{ width: size, height: size, background: bg, color: tone === "dark" ? "var(--zv-text)" : "#141414" }}><Icon className="size-[48%]" strokeWidth={1.75} aria-hidden /></span>;
}

/** Controle segmentado: trilho em poço, opção ativa elevada. */
export function Segmented<T extends string | number>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div role="tablist" className={clsx("no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-[14px] bg-surface-2 p-1", className)}>
      {options.map((o) => (
        <button key={String(o.value)} role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)} className={clsx("zv-press flex-1 shrink-0 whitespace-nowrap rounded-[10px] px-3.5 py-2 text-[13px] font-semibold", o.value === value ? "bg-surface text-fg shadow-[var(--zv-highlight),0_2px_8px_-2px_rgb(0_0_0/.35)]" : "text-muted hover:text-fg")}>{o.label}</button>
      ))}
    </div>
  );
}

/** Chip de filtro: neutro; selecionado inverte (texto escuro sobre claro). */
export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void; color?: string }) {
  return <button onClick={onClick} aria-pressed={!!active} className={clsx("zv-press shrink-0 rounded-[10px] border px-3 py-[7px] text-[13px] font-medium", active ? "border-transparent bg-fg text-bg" : "border-line-strong text-muted hover:text-fg")}>{children}</button>;
}

/** Botão de ícone do cabeçalho. */
export function RoundBtn({ children, label, onClick, className }: { children: ReactNode; label: string; onClick?: () => void; className?: string }) {
  return <button aria-label={label} onClick={onClick} className={clsx("zv-press relative grid size-10 place-items-center rounded-[12px] border border-line bg-surface text-fg", className)}>{children}</button>;
}

/** Cartão de destaque (grafite com halo lima). */
export function Hero({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx("zv-card zv-hero relative overflow-hidden p-5", className)}>{children}</section>;
}

/** Mascote da Zennvy AI (ilustração própria em SVG). */
export function RobotMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 130" className={clsx("zv-bob", className)} role="img" aria-label="Mascote da Zennvy AI">
      <ellipse cx="60" cy="122" rx="30" ry="5" fill="#141414" opacity=".12" />
      <rect x="22" y="70" width="76" height="46" rx="23" fill="#fff" /><rect x="22" y="70" width="76" height="46" rx="23" fill="url(#rg)" opacity=".5" />
      <rect x="10" y="84" width="14" height="20" rx="7" fill="#e9e4f2" /><rect x="96" y="84" width="14" height="20" rx="7" fill="#e9e4f2" />
      <rect x="28" y="18" width="64" height="56" rx="28" fill="#fff" />
      <rect x="35" y="30" width="50" height="32" rx="16" fill="#1a1a1a" />
      <ellipse cx="50" cy="46" rx="6" ry="7" fill="#f2f52d" /><ellipse cx="70" cy="46" rx="6" ry="7" fill="#f2f52d" />
      <rect x="57" y="6" width="6" height="14" rx="3" fill="#bfa3fc" /><circle cx="60" cy="6" r="5" fill="#bfa3fc" />
      <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#cdbdf5" /></linearGradient></defs>
    </svg>
  );
}

/** Copo d'água com ondas; nível = progresso real. */
export function WaterGlass({ pct, height = 190 }: { pct: number; height?: number }) {
  const level = Math.max(0, Math.min(1, pct));
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(level), 80); return () => clearTimeout(t); }, [level]);
  const wave = "M0 20 Q 50 0 100 20 T 200 20 T 300 20 T 400 20 V 120 H 0 Z";
  return (
    <div className="relative mx-auto overflow-hidden rounded-[28px] bg-black/10" style={{ width: height * 0.72, height }} role="img" aria-label={`${Math.round(level * 100)}% da meta de água`}>
      <div className="absolute inset-x-0 bottom-0 transition-[height] duration-[1400ms] ease-[cubic-bezier(.2,.7,.2,1)]" style={{ height: `${shown * 100}%` }}>
        <svg className="zv-wave-slow absolute -top-3 left-0 h-6 w-[200%] opacity-60" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden><path d={wave} fill="#4fb3f6" /></svg>
        <svg className="zv-wave absolute -top-2 left-0 h-6 w-[200%]" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden><path d={wave} fill="#4fb3f6" /></svg>
        <div className="absolute inset-x-0 bottom-0 top-3" style={{ background: "linear-gradient(180deg,#4fb3f6,#2d7fd0)" }} />
      </div>
      <div className="absolute inset-0 grid place-items-center"><span className="tnum text-4xl font-bold text-white drop-shadow-[0_2px_8px_rgb(0_0_0/.35)]">{Math.round(level * 100)}%</span></div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) { return <div className={clsx("zv-skeleton rounded-2xl", className)} aria-hidden />; }

/** Haltere horizontal (como na navegação da referência). */
export function DumbbellIcon({ className, strokeWidth = 1.8 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 9.5v5M6.5 7v10M17.5 7v10M21 9.5v5M6.5 12h11" />
    </svg>
  );
}

/** Menu de 4 pontos (2×2) do cabeçalho da referência. */
export function DotsGridIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden><circle cx="7" cy="7" r="3" /><circle cx="17" cy="7" r="3" /><circle cx="7" cy="17" r="3" /><circle cx="17" cy="17" r="3" /></svg>;
}

/** Ilustração de corredor (pictograma próprio) para cards de Move. */
export function RunnerArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="64" cy="16" r="8" fill="currentColor" stroke="none" />
      <path d="M58 30 49 55M57 35l17 9 9-7M56 36 40 43 34 56M49 55l17 13-6 24M49 55 33 70l-15-3" />
    </svg>
  );
}
