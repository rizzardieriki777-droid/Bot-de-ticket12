"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { removeWater } from "@/modules/hydration/actions";

export function WaterLogList({ logs }: { logs: { id: string; logged_at: string; amount_ml: number }[] }) {
  const [pending, start] = useTransition();
  if (!logs.length) return <p className="text-sm text-muted">Nenhum registro hoje.</p>;
  return (
    <ul className="divide-y divide-line">
      {logs.map((l) => (
        <li key={l.id} className="flex items-center justify-between py-2.5 text-sm">
          <span className="tnum font-semibold">{l.amount_ml} ml</span>
          <span className="flex items-center gap-3 text-muted">
            {new Date(l.logged_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            <button aria-label="Remover registro" disabled={pending} onClick={() => start(async () => { await removeWater(l.id); })} className="rounded-lg p-1.5 hover:bg-surface-2 hover:text-danger"><Trash2 className="size-4" /></button>
          </span>
        </li>
      ))}
    </ul>
  );
}
