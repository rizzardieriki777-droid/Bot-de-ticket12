import clsx from "clsx";
import Link from "next/link";

export function RangeTabs({ base, current, options }: { base: string; current: number; options: { days: number; label: string }[] }) {
  return (
    <div role="tablist" className="inline-flex rounded-full border border-line bg-surface-2 p-1">
      {options.map((o) => (
        <Link
          key={o.days} role="tab" aria-selected={o.days === current} href={`${base}?range=${o.days}`} scroll={false}
          className={clsx("rounded-full px-3.5 py-1.5 text-xs font-bold transition", o.days === current ? "bg-brand text-ink" : "text-muted hover:text-fg")}
        >{o.label}</Link>
      ))}
    </div>
  );
}

export function parseRange(v: string | undefined, allowed = [7, 30, 90], fallback = 7): number {
  const n = Number(v);
  return allowed.includes(n) ? n : fallback;
}
