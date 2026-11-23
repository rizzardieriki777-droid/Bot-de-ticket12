"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteActivity } from "@/modules/activity/actions";
import { Button } from "@/components/ui/Button";

export function DeleteActivity({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="danger" size="sm" disabled={pending} onClick={() => { if (window.confirm("Excluir esta atividade? Não é possível desfazer.")) start(async () => { await deleteActivity(id); router.push("/move"); }); }}>Excluir atividade</Button>;
}
