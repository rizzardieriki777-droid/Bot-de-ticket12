import clsx from "clsx";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const tone = {
  info: { cls: "bg-surface-2 text-fg", icon: Info, color: "var(--zv-muted)" },
  warn: { cls: "bg-[color-mix(in_srgb,var(--zv-warn)_11%,var(--zv-surface))] text-fg", icon: TriangleAlert, color: "var(--zv-warn)" },
  error: { cls: "bg-[color-mix(in_srgb,var(--zv-danger)_12%,var(--zv-surface))] text-fg", icon: CircleAlert, color: "var(--zv-danger)" },
  ok: { cls: "bg-[color-mix(in_srgb,var(--zv-ok)_12%,var(--zv-surface))] text-fg", icon: CircleCheck, color: "var(--zv-ok)" },
} as const;

export function Notice({ kind = "info", title, children, className }: { kind?: keyof typeof tone; title?: string; children: ReactNode; className?: string }) {
  const t = tone[kind]; const Icon = t.icon;
  return (
    <div role={kind === "error" ? "alert" : "note"} className={clsx("zv-rise flex gap-3 rounded-[14px] px-3.5 py-3 text-sm", t.cls, className)}>
      <Icon className="mt-px size-[18px] shrink-0" style={{ color: t.color }} strokeWidth={1.9} aria-hidden />
      <div className="min-w-0">
        {title && <p className="mb-0.5 text-[13px] font-semibold">{title}</p>}
        <div className="text-[13px] leading-relaxed text-fg/85">{children}</div>
      </div>
    </div>
  );
}

/** Selo padrão para qualquer valor que não é uma medição direta. */
export function EstimateBadge({ children = "Estimativa" }: { children?: ReactNode }) {
  return <span className="inline-flex items-center rounded-md border border-line-strong px-1.5 py-[3px] align-middle text-[9.5px] font-semibold uppercase leading-none tracking-[.1em] text-muted">{children}</span>;
}
