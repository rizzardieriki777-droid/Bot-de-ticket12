import clsx from "clsx";
import type { ReactNode } from "react";

const tone = {
  info: "bg-surface-2 text-fg",
  warn: "bg-[color-mix(in_srgb,var(--zv-warn)_16%,var(--zv-surface))] text-fg",
  error: "bg-[color-mix(in_srgb,var(--zv-danger)_16%,var(--zv-surface))] text-fg",
  ok: "bg-[color-mix(in_srgb,var(--zv-ok)_16%,var(--zv-surface))] text-fg",
} as const;

export function Notice({ kind = "info", title, children, className }: { kind?: keyof typeof tone; title?: string; children: ReactNode; className?: string }) {
  return (
    <div role={kind === "error" ? "alert" : "note"} className={clsx("rounded-2xl px-4 py-3 text-sm", tone[kind], className)}>
      {title && <p className="mb-0.5 font-semibold">{title}</p>}
      <div className="text-[13px] leading-relaxed opacity-90">{children}</div>
    </div>
  );
}

/** Selo padrão para qualquer valor que não é uma medição direta. */
export function EstimateBadge({ children = "Estimativa" }: { children?: ReactNode }) {
  return <span className="inline-flex items-center rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">{children}</span>;
}
