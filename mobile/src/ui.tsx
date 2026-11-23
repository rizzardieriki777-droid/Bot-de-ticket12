import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";

/** Mapeia receitas → fotos hospedadas em /img (licenças e créditos em img/credits.json). */
export const RECIPE_IMG: Record<string, string> = {
  "shake-de-chocolate-com-pasta-de-amendoim": "shake", "overnight-oats-com-iogurte-e-granola": "oats", "mingau-de-aveia-com-chocolate": "porridge",
  "panqueca-de-aveia-e-ovo-com-pasta-de-amendoim": "pancake", "tapioca-recheada-com-atum-e-requeijao": "tapioca", "pasta-cremosa-de-atum": "tuna",
  "omelete-cremosa-de-requeijao": "omelette", "vitamina-cremosa-de-amendoa-e-cacau": "cocoa",
};

export interface Credit { title: string; artist: string; license: string; page: string }
let creditsP: Promise<Record<string, Credit>> | null = null;
export const loadCredits = (): Promise<Record<string, Credit>> => (creditsP ??= fetch("./img/credits.json").then((r) => (r.ok ? (r.json() as Promise<Record<string, Credit>>) : {})).catch(() => ({})));
/** Crédito da foto: tenta cada chave em ordem (prato → composição de embalagens). */
export function useCredit(keys: string[]) {
  const [c, setC] = useState<Credit | null>(null); const k = keys.join("|");
  useEffect(() => { let on = true; void loadCredits().then((m) => { if (on) setC(k.split("|").map((x) => m[x]).find(Boolean) ?? null); }); return () => { on = false; }; }, [k]);
  return c;
}

/** Foto hospedada com fallback em gradiente (nunca mostra imagem quebrada). */
export function Photo({ name, alt = "", className, tint = "from-indigo-500/40 to-fuchsia-500/40", eager = false }: { name: string | string[]; alt?: string; className?: string; tint?: string; eager?: boolean }) {
  const names = Array.isArray(name) ? name : [name];
  const [idx, setIdx] = useState(0); const [loaded, setLoaded] = useState(false);
  const ok = idx < names.length;
  return (
    <div className={clsx("overflow-hidden bg-gradient-to-br", tint, !/\b(absolute|fixed)\b/.test(className ?? "") && "relative", className)}>
      {!loaded && ok && <div className="zv-skeleton absolute inset-0" aria-hidden />}
      {ok && <img key={names[idx]} src={`./img/${names[idx]}.webp`} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setIdx((i) => i + 1); }} className={clsx("absolute inset-0 size-full object-cover transition duration-700", loaded ? "scale-100 opacity-100" : "scale-105 opacity-0")} />}
    </div>
  );
}

/** Cartão-foto com sobreposição em gradiente e conteúdo por cima. */
export function PhotoCard({ name, children, className, accent, tint }: { name: string | string[]; children: ReactNode; className?: string; accent?: string; tint?: string }) {
  return (
    <div className={clsx("group relative isolate overflow-hidden rounded-card border border-line card-lift", className)} style={accent ? ({ "--a": accent } as React.CSSProperties) : undefined}>
      <Photo name={name} tint={tint} className="absolute inset-0 -z-10 transition duration-700 group-hover:scale-105" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#060914]/95 via-[#060914]/55 to-[#060914]/5" aria-hidden />
      <div className="relative flex h-full flex-col justify-end p-5 text-white">{children}</div>
    </div>
  );
}

/** Ícone em "pílula" colorida por área (move/food/water/body/ai). */
export function AccentIcon({ icon: Icon, color, size = 40 }: { icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; color: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-2xl" style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}>
      <Icon className="size-[52%]" aria-hidden />
    </span>
  );
}

export function Chip({ active, children, onClick, color }: { active?: boolean; children: ReactNode; onClick?: () => void; color?: string }) {
  return (
    <button onClick={onClick} className={clsx("shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition active:scale-95", active ? "border-transparent bg-brand text-white shadow-[0_6px_16px_-8px_rgb(139_92_246/.9)]" : "border-line bg-surface text-muted hover:text-fg")} style={active && color ? { background: color, backgroundImage: "none", color: "#06101f" } : undefined}>{children}</button>
  );
}

export function Hero({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx("mesh relative overflow-hidden rounded-[28px] border border-line p-5 shadow-[var(--zv-shadow)]", className)}><div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-fuchsia-500/20 blur-3xl zv-float" aria-hidden />{children}</section>;
}

/** Copo d'água com ondas animadas; o nível reflete o progresso real. */
export function WaterGlass({ pct, height = 190 }: { pct: number; height?: number }) {
  const level = Math.max(0, Math.min(1, pct));
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(level), 80); return () => clearTimeout(t); }, [level]);
  const wave = "M0 20 Q 50 0 100 20 T 200 20 T 300 20 T 400 20 V 120 H 0 Z";
  return (
    <div className="relative mx-auto overflow-hidden rounded-[28px] border border-line bg-surface-2" style={{ width: height * 0.72, height }} role="img" aria-label={`${Math.round(level * 100)}% da meta de água`}>
      <div className="absolute inset-x-0 bottom-0 transition-[height] duration-[1400ms] ease-[cubic-bezier(.2,.7,.2,1)]" style={{ height: `${shown * 100}%` }}>
        <svg className="zv-wave-slow absolute -top-3 left-0 h-6 w-[200%] opacity-60" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden><path d={wave} fill="var(--c-water)" /></svg>
        <svg className="zv-wave absolute -top-2 left-0 h-6 w-[200%]" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden><path d={wave} fill="var(--c-water)" /></svg>
        <div className="absolute inset-x-0 top-3 bottom-0" style={{ background: "linear-gradient(180deg, var(--c-water), color-mix(in srgb, var(--c-water) 55%, #1e3a8a))" }} />
      </div>
      <div className="absolute inset-0 grid place-items-center"><span className="tnum text-4xl font-black text-white drop-shadow-[0_2px_8px_rgb(0_0_0/.45)]">{Math.round(level * 100)}%</span></div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) { return <div className={clsx("zv-skeleton rounded-2xl", className)} aria-hidden />; }
