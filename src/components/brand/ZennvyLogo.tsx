import clsx from "clsx";
import { ZennvyMark } from "./ZennvyMark";

/** Selo com o Z sobre amarelo (app icon) + wordmark opcional. */
export function ZennvyLogo({ size = 40, wordmark = true, className }: { size?: number; wordmark?: boolean; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-3", className)}>
      <span
        className="grid place-items-center rounded-[28%] bg-brand text-ink"
        style={{ width: size, height: size }}
        aria-hidden={wordmark}
      >
        <ZennvyMark className="w-[62%]" title="ZENNVY" />
      </span>
      {wordmark && (
        <span className="text-lg font-black uppercase tracking-[0.22em] text-fg" style={{ fontSize: size * 0.45 }}>
          Zennvy
        </span>
      )}
    </span>
  );
}
