import type { SVGProps } from "react";

/* Pictogramas próprios do ZENNVY: grade 24, traço 1.75, pontas arredondadas — mesmo idioma do lucide. */
type P = SVGProps<SVGSVGElement> & { strokeWidth?: number };
const svg = (p: P) => ({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: p.strokeWidth ?? 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...p });

export function RunIcon(p: P) {
  return <svg {...svg(p)}><circle cx="15" cy="4.4" r="1.9" /><path d="M13.6 8.2 11 13.6M13.4 8.6l3.1 2.4 2.6-1.4M13.4 8.6 9.6 9.9l-2 2.6M11 13.6l3.4 2.5-1 4.9M11 13.6l-2.6 3.9-3.9-.3" /></svg>;
}
export function WalkIcon(p: P) {
  return <svg {...svg(p)}><circle cx="12.6" cy="4.4" r="1.9" /><path d="M12.2 8.2 11.6 14M12.1 9.2l2.6 3.1M12.1 9.2l-2.7 2.9M11.6 14l2 3.4.4 3.6M11.6 14l-1.5 3.5L8.6 21" /></svg>;
}
export function TreadmillIcon(p: P) {
  return <svg {...svg(p)}><circle cx="10.2" cy="4.6" r="1.7" /><path d="M9.2 7.9 7.7 12.2M9.1 8.4l2.4 1.9 1.6-.9M9.1 8.4l-2.9.9M7.7 12.2l2.4 1.9-.4 2.6M7.7 12.2l-1.9 2.9H3.9M2.5 19.5h15.5M18 19.5 20.6 8.5h-3" /><circle cx="4.5" cy="19.5" r=".2" /><circle cx="16" cy="19.5" r=".2" /></svg>;
}
/** Ícone da área Move na navegação. */
export const MoveIcon = RunIcon;
