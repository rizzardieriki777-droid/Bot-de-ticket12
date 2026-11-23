"use client";

import { useState, useTransition } from "react";
import { reportFoodCorrection } from "@/modules/foods/actions";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

export function CorrectionForm({ foodId }: { foodId: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (!open) return <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>Encontrou um erro? Sugerir correção</Button>;
  return (
    <div className="space-y-2">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex.: a embalagem informa 12 g de proteína por 100 g, e aqui aparece 2 g." maxLength={1000} />
      <div className="flex gap-2">
        <Button size="sm" disabled={pending || text.trim().length < 3} onClick={() => start(async () => { const r = await reportFoodCorrection(foodId, text, ""); setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: "Obrigado! Sua sugestão foi enviada para revisão." }); if (!r.error) setText(""); })}>Enviar</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
      </div>
      {msg && <Notice kind={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
    </div>
  );
}
