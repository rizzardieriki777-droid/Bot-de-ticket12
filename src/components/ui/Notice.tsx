import clsx from "clsx";
import type { ReactNode } from "react";

const tone = {
  info: "border-line bg-surface-2 text-fg",
  warn: "border-warn/40 bg-warn/10 text-fg",
  error: "border-danger/40 bg-danger/10 text-fg",
  ok: "border-ok/40 bg-ok/10 text-fg",
} as const;

export function Notice({ kind = "info", title, children, className }: { kind?: keyof typeof tone; title?: string; children: ReactNode; className?: string }) {
  return (
    <div role={kind === "error" ? "alert" : "note"} className={clsx("rounded-xl border px-4 py-3 text-sm", tone[kind], className)}>
      {title && <p className="mb-0.5 font-bold">{title}</p>}
      <div className="text-[13px] leading-relaxed opacity-90">{children}</div>
    </div>
  );
}

/** Selo padrão para qualquer valor que não é uma medição direta. */
export function EstimateBadge({ children = "Estimativa" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
      {children}
    </span>
  );
}
