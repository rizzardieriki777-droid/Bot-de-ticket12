import clsx from "clsx";
import type { HTMLAttributes, ReactNode } from "react";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx("rounded-card border border-line bg-surface p-5 shadow-[var(--zv-shadow)]", className)} {...rest} />;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.18em] text-muted"><span className="h-3 w-1 rounded-full bg-brand" aria-hidden />{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[2rem] font-black leading-[1.05] tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-prose text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Stat({ label, value, unit, hint, big }: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; big?: boolean }) {
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">{label}</div>
      <div className={clsx("tnum font-black leading-none", big ? "mt-2 text-5xl sm:text-6xl" : "mt-1.5 text-2xl")}>
        {value}
        {unit && <span className={clsx("ml-1 font-semibold text-muted", big ? "text-xl" : "text-sm")}>{unit}</span>}
      </div>
      {hint && <div className="mt-1.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
