import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** Painel que sobe da base (menus, edição rápida). Fecha com Esc, toque fora ou no X. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fechar" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className="zv-rise relative max-h-[88dvh] w-full max-w-[460px] overflow-y-auto rounded-t-[32px] bg-surface p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none md:rounded-[32px]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted/40 md:hidden" aria-hidden />
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-semibold">{title}</h2><button aria-label="Fechar" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-surface-2"><X className="size-4" /></button></div>
        {children}
      </div>
    </div>
  );
}
