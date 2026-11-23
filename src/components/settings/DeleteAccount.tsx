"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

export function DeleteAccount() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true); setError(null);
    const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: text }) });
    if (res.ok) { router.replace("/"); router.refresh(); return; }
    setError((await res.json().catch(() => ({}))).error ?? "Falha ao excluir.");
    setBusy(false);
  }
  return (
    <div className="space-y-3">
      <Notice kind="warn">Exclui permanentemente perfil, registros, atividades, mensagens da IA e fotos. Não pode ser desfeito. Exporte seus dados antes, se quiser.</Notice>
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder='Digite "EXCLUIR" para confirmar' aria-label="Confirmação de exclusão" />
      {error && <Notice kind="error">{error}</Notice>}
      <Button variant="danger" disabled={text !== "EXCLUIR" || busy} onClick={run}>{busy ? "Excluindo…" : "Excluir minha conta"}</Button>
    </div>
  );
}
