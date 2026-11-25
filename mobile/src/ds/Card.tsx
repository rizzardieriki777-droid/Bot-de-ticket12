import clsx from "clsx";
import { ChevronLeft } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

export type CardTone = "dark" | "lime" | "lav" | "pink";
const TONE: Record<CardTone, string> = { dark: "", lime: "zv-hero", lav: "zv-hero-lav", pink: "zv-hero-lav" };

/** Superfície padrão: grafite #292929, borda de 1 px e brilho superior sutil. `tone` só adiciona um halo de cor no canto. */
export function Card({ className, tone = "dark", ...rest }: HTMLAttributes<HTMLDivElement> & { tone?: CardTone }) {
  return <div className={clsx("zv-card p-5", TONE[tone], className)} {...rest} />;
}

/** Marcador de seção: lâmina inclinada + rótulo em caixa alta. */
export function Eyebrow({ children, color = "var(--zv-lime)", className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <p className={clsx("t-eyebrow flex items-center gap-2", className)}>
      <span aria-hidden className="zv-blade h-2.5 w-1.5" style={{ background: color }} />
      {children}
    </p>
  );
}

export function SectionTitle({ children, action, eyebrow }: { children: ReactNode; action?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="mb-1.5">{eyebrow}</Eyebrow>}
        <h2 className="t-title text-[17px]">{children}</h2>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Cabeçalho de seção fora de cartão (nível da página). */
export function SectionHead({ title, action, color }: { title: ReactNode; action?: ReactNode; color?: string }) {
  return (
    <div className="mb-3 mt-1 flex items-center justify-between gap-3 px-0.5">
      <Eyebrow color={color}>{title}</Eyebrow>
      {action}
    </div>
  );
}

/** Link de ação discreto ("Ver tudo"). */
export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="zv-press rounded-full px-2 py-1 text-[13px] font-semibold text-accent">{children}</Link>;
}

export function BackLink({ to, label }: { to?: string; label: string }) {
  const nav = useNavigate();
  const cls = "zv-press -ml-1 inline-flex h-9 items-center gap-1 rounded-full pr-3 pl-1 text-[13px] font-semibold text-muted hover:text-fg";
  const inner = <><ChevronLeft className="size-[18px]" strokeWidth={2} aria-hidden />{label}</>;
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button onClick={() => nav(-1)} className={cls}>{inner}</button>;
}

export function PageHeader({ title, subtitle, action, eyebrow, back }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; eyebrow?: ReactNode; back?: { to?: string; label: string } }) {
  return (
    <header className="mb-6">
      {back && <div className="mb-3"><BackLink {...back} /></div>}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
          <h1 className="t-display text-[30px]">{title}</h1>
          {subtitle && <p className="mt-2 max-w-prose text-[14px] text-muted">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}

export function Stat({ label, value, unit, hint, big, className }: { label: ReactNode; value: ReactNode; unit?: string; hint?: ReactNode; big?: boolean; className?: string }) {
  return (
    <div className={className}>
      <div className="text-[12px] font-medium text-muted">{label}</div>
      <div className={clsx("t-num", big ? "mt-2 text-[44px]" : "mt-1.5 text-[22px]")}>
        {value}
        {unit && <span className={clsx("t-unit ml-1", big ? "text-lg" : "text-[12px]")}>{unit}</span>}
      </div>
      {hint && <div className="mt-1 text-[12px] text-muted">{hint}</div>}
    </div>
  );
}

/** Estado vazio: ícone em poço, título e próximo passo. Nunca um espaço em branco. */
export function EmptyState({ title, description, action, icon: Icon, compact }: { title: string; description?: string; action?: ReactNode; icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>; compact?: boolean }) {
  return (
    <div className={clsx("flex flex-col items-center text-center", compact ? "py-5" : "py-8")}>
      {Icon && <span className="zv-well mb-3 grid size-12 place-items-center text-muted"><Icon className="size-[22px]" strokeWidth={1.75} /></span>}
      <p className="text-[15px] font-semibold">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-[30ch] text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
