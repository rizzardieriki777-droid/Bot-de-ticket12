import { useId, type SVGProps } from "react";
import { LAV_PATH, LIME_PATH, MARK_VIEWBOX } from "./brandPaths";

/** Símbolo Z bicolor do ZENNVY: lâmina superior lima, inferior lavanda (gradiente). */
export function ZennvyMark({ title = "ZENNVY", mono, ...props }: SVGProps<SVGSVGElement> & { title?: string; mono?: string }) {
  const id = useId();
  return (
    <svg viewBox={MARK_VIEWBOX} role="img" aria-label={title} {...props}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0.35"><stop offset="0" stopColor="#e9d4ff" /><stop offset="1" stopColor="#bd8dfb" /></linearGradient>
      </defs>
      <path fillRule="evenodd" d={LIME_PATH} fill={mono ?? "#e7fb70"} />
      <path fillRule="evenodd" d={LAV_PATH} fill={mono ?? `url(#${id})`} />
    </svg>
  );
}
