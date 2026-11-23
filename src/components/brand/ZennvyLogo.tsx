import clsx from "clsx";
import { ZennvyMark } from "./ZennvyMark";

/** Selo com o Z sobre o gradiente aurora + wordmark opcional. */
export function ZennvyLogo({ size = 40, wordmark = true, className }: { size?: number; wordmark?: boolean; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-3", className)}>
      <span className="bg-brand zv-aurora grid place-items-center rounded-[30%] text-white shadow-[0_8px_24px_-8px_rgb(139_92_246/.8)]" style={{ width: size, height: size }} aria-hidden={wordmark}>
        <ZennvyMark className="w-[58%] text-white" title="ZENNVY" />
      </span>
      {wordmark && <span className="font-black uppercase tracking-[0.24em] text-fg" style={{ fontSize: size * 0.42 }}>Zennvy</span>}
    </span>
  );
}
