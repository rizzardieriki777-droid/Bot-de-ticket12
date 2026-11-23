"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { savePhotoRecord } from "@/modules/profile/actions";
import { Select } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

const MAX_BYTES = 8 * 1024 * 1024;

export function PhotoUploader({ userId, today }: { userId: string; today: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [angle, setAngle] = useState<"front" | "side" | "back" | "other">("front");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setMsg({ ok: false, text: "Selecione uma imagem." });
    if (file.size > MAX_BYTES) return setMsg({ ok: false, text: "Imagem acima de 8 MB." });
    setBusy(true); setMsg(null);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from("progress-photos").upload(path, file, { contentType: file.type, upsert: false });
    if (error) { setBusy(false); return setMsg({ ok: false, text: "Falha no envio." }); }
    const r = await savePhotoRecord(path, angle, today);
    if (r.error) await createClient().storage.from("progress-photos").remove([path]);
    setBusy(false);
    setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: "Foto salva em armazenamento privado." });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={angle} onChange={(e) => setAngle(e.target.value as typeof angle)} className="max-w-40" aria-label="Ângulo">
          <option value="front">Frente</option><option value="side">Lado</option><option value="back">Costas</option><option value="other">Outro</option>
        </Select>
        <label className={`inline-flex h-11 cursor-pointer items-center rounded-full bg-brand px-6 text-[15px] font-semibold text-ink ${busy ? "opacity-50" : ""}`}>
          {busy ? "Enviando…" : "Adicionar foto"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={onFile} />
        </label>
      </div>
      {msg && <Notice kind={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
    </div>
  );
}
