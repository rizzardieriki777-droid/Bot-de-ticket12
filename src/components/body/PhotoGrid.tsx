"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { removePhoto } from "@/modules/profile/actions";

export function PhotoGrid({ photos }: { photos: { id: string; url: string; taken_on: string; angle: string }[] }) {
  const [pending, start] = useTransition();
  if (!photos.length) return <p className="text-sm text-muted">Nenhuma foto ainda.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {photos.map((p) => (
        <li key={p.id} className="group relative overflow-hidden rounded-xl border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.url} alt={`Foto de ${new Date(`${p.taken_on}T12:00:00Z`).toLocaleDateString("pt-BR")}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/60 px-2 py-1.5 text-[11px] text-white">
            {new Date(`${p.taken_on}T12:00:00Z`).toLocaleDateString("pt-BR")}
            <button aria-label="Remover foto" disabled={pending} onClick={() => start(async () => { await removePhoto(p.id); })}><Trash2 className="size-4" /></button>
          </div>
        </li>
      ))}
    </ul>
  );
}
