"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { removeMedication } from "@/modules/profile/actions";

export function MedicationList({ items }: { items: { id: string; name: string; dose: string | null }[] }) {
  const [pending, start] = useTransition();
  if (!items.length) return <p className="text-sm text-muted">Nenhum medicamento informado.</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((m) => (
        <li key={m.id} className="flex items-center justify-between py-2.5 text-sm">
          <span><span className="font-semibold">{m.name}</span>{m.dose && <span className="ml-2 text-muted">{m.dose}</span>}</span>
          <button aria-label={`Remover ${m.name}`} disabled={pending} onClick={() => start(async () => { await removeMedication(m.id); })} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-danger"><Trash2 className="size-4" /></button>
        </li>
      ))}
    </ul>
  );
}
