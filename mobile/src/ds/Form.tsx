import clsx from "clsx";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const control = "w-full rounded-[14px] border border-transparent bg-surface-2 px-4 text-[15px] text-fg placeholder:text-faint outline-none transition focus:border-line-strong focus:bg-surface-3 focus:ring-2 focus:ring-[color-mix(in_srgb,var(--zv-lav)_35%,transparent)]";

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[12px] font-semibold text-muted">{label}</label>
      {children}
      {hint && !error && <p className="text-[12px] text-faint">{hint}</p>}
      {error && <p role="alert" className="text-[12px] text-danger">{error}</p>}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) { return <input className={clsx(control, "h-12", className)} {...rest} />; }
export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={clsx(control, "h-12 appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23999' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...rest} />;
}
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea className={clsx(control, "min-h-24 py-3", className)} {...rest} />; }

/** Interruptor (substitui o checkbox): rótulo à esquerda, trilho à direita. Continua sendo um input checkbox nativo. */
export function Checkbox({ label, description, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; description?: ReactNode }) {
  return (
    <label className={clsx("flex cursor-pointer items-center justify-between gap-4 py-1", className)}>
      <span className="min-w-0 text-[14px]"><span className="font-medium">{label}</span>{description && <span className="mt-0.5 block text-[12px] leading-snug text-muted">{description}</span>}</span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" {...rest} />
        <span aria-hidden className="h-[28px] w-[46px] rounded-full bg-surface-3 transition-colors peer-checked:bg-lime peer-focus-visible:ring-2 peer-focus-visible:ring-lav" />
        <span aria-hidden className="absolute left-[3px] top-[3px] size-[22px] rounded-full bg-fg shadow transition-transform peer-checked:translate-x-[18px] peer-checked:bg-ink" />
      </span>
    </label>
  );
}
