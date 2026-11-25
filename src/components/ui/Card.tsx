import clsx from "clsx";
import type { HTMLAttributes, ReactNode } from "react";

export type CardTone = "dark" | "lime" | "lav" | "pink";
const TONE: Record<CardTone, string> = { dark: "card-dark", lime: "card-lime", lav: "card-lav", pink: "card-pink" };

/** Card arredondado (24 px) sem borda, como na referência. `tone` troca para os cards pastéis. */
export function Card({ className, tone = "dark", ...rest }: HTMLAttributes<HTMLDivElement> & { tone?: CardTone }) {
  return <div className={clsx("rounded-[24px] p-5", TONE[tone], tone === "dark" && "shadow-[var(--zv-shadow)]", className)} {...rest} />;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-semibold leading-tight">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold leading-[1.1] tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 max-w-prose text-[15px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Stat({ label, value, unit, hint, big }: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; big?: boolean }) {
  return (
    <div>
      <div className="text-[13px] text-muted">{label}</div>
      <div className={clsx("tnum font-bold leading-none", big ? "mt-2 text-5xl" : "mt-1.5 text-2xl")}>
        {value}
        {unit && <span className={clsx("ml-1 font-medium text-muted", big ? "text-2xl" : "text-sm")}>{unit}</span>}
      </div>
      {hint && <div className="mt-1.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-[24px] border border-dashed border-muted/30 px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
