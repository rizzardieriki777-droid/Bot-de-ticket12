import clsx from "clsx";
import { WORDMARK_PATH, WORDMARK_VIEWBOX } from "./brandPaths";
import { ZennvyMark } from "./ZennvyMark";

/** Wordmark ZENNVY (itálico extendido). Usa `currentColor`. */
export function ZennvyWordmark({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox={WORDMARK_VIEWBOX} role="img" aria-label="ZENNVY" className={className} style={style} fill="currentColor">
      <path fillRule="evenodd" d={WORDMARK_PATH} />
    </svg>
  );
}

/** Símbolo + wordmark. `size` = altura do símbolo em px. */
export function ZennvyLogo({ size = 36, wordmark = true, className, mono }: { size?: number; wordmark?: boolean; className?: string; mono?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-2.5 text-fg", className)}>
      <ZennvyMark mono={mono} style={{ height: size, width: size * 1.5 }} title={wordmark ? "" : "ZENNVY"} aria-hidden={wordmark} />
      {wordmark && <ZennvyWordmark className="" style={{ height: size * 0.58 }} />}
    </span>
  );
}
