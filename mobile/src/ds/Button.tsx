import clsx from "clsx";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { Link } from "react-router-dom";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "lav" | "outline";
type Size = "sm" | "md" | "lg";

const base = "inline-flex items-center justify-center gap-2 rounded-[14px] font-semibold zv-press select-none whitespace-nowrap disabled:opacity-40 disabled:pointer-events-none";
const variants: Record<Variant, string> = {
  primary: "bg-lime text-ink hover:brightness-[.97]",
  lav: "bg-lav text-ink hover:brightness-[.97]",
  secondary: "bg-surface-2 text-fg hover:bg-surface-3",
  outline: "border border-line-strong text-fg hover:bg-surface-2",
  ghost: "text-fg hover:bg-surface-2",
  danger: "bg-[color-mix(in_srgb,var(--zv-danger)_14%,transparent)] text-danger hover:bg-[color-mix(in_srgb,var(--zv-danger)_22%,transparent)]",
};
const sizes: Record<Size, string> = { sm: "h-10 px-4 text-[13px]", md: "h-12 px-5 text-[15px]", lg: "h-[54px] px-7 text-[15px]" };

export function buttonClass(v: Variant = "primary", s: Size = "md", extra?: string) {
  return clsx(base, variants[v], sizes[s], extra);
}

export function Button({ variant = "primary", size = "md", className, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}

export function LinkButton({ variant = "primary", size = "md", className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}
