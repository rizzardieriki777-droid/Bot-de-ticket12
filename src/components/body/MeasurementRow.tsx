"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { removeMeasurement } from "@/modules/profile/actions";

export function DeleteMeasurement({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button aria-label="Remover registro" disabled={pending} onClick={() => start(async () => { await removeMeasurement(id); })} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-danger"><Trash2 className="size-4" /></button>
  );
}
