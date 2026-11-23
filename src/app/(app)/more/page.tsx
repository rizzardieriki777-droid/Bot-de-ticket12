import Link from "next/link";
import type { Metadata } from "next";
import { NAV } from "@/components/shell/nav";
import { PageHeader } from "@/components/ui/Card";

export const metadata: Metadata = { title: "Mais" };

export default function MorePage() {
  return (
    <>
      <PageHeader title="Mais" />
      <ul className="grid gap-2">
        {NAV.filter((n) => !n.primary).map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-4 font-semibold">
              <span className="grid size-9 place-items-center rounded-xl bg-brand text-ink"><Icon className="size-5" aria-hidden /></span>{label}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
