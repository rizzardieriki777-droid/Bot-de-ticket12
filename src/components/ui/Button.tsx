import clsx from "clsx";
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-200 active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none select-none";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-[0_10px_26px_-10px_rgb(139_92_246/.9)] hover:brightness-110",
  secondary: "bg-surface-2 text-fg border border-line hover:border-accent/50",
  ghost: "text-fg hover:bg-surface-2",
  danger: "bg-danger/10 text-danger border border-danger/40 hover:bg-danger/20",
};
const sizes: Record<Size, string> = { sm: "h-10 px-4 text-sm", md: "h-11 px-6 text-[15px]", lg: "h-14 px-8 text-base" };

export function buttonClass(v: Variant = "primary", s: Size = "md", extra?: string) {
  return clsx(base, variants[v], sizes[s], extra);
}

export function Button({ variant = "primary", size = "md", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...rest} />;
}

export function LinkButton({ variant = "primary", size = "md", className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}
