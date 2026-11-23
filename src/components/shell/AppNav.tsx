"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MORE_ITEM, NAV } from "./nav";

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

export function SidebarNav() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href} href={href} aria-current={isActive(path, href) ? "page" : undefined}
          className={clsx("flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition",
            isActive(path, href) ? "bg-brand text-ink" : "text-muted hover:bg-surface-2 hover:text-fg")}
        >
          <Icon className="size-[18px]" aria-hidden /> {label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  const items = [...NAV.filter((n) => n.primary), MORE_ITEM];
  const moreActive = !NAV.filter((n) => n.primary).some((n) => isActive(path, n.href));
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/more" ? moreActive : isActive(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={clsx("flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold", active ? "text-accent" : "text-muted")}>
                <span className={clsx("grid h-7 w-12 place-items-center rounded-full transition", active && "bg-brand text-ink")}><Icon className="size-5" aria-hidden /></span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
