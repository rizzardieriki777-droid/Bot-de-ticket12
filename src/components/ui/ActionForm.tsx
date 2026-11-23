"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "./Button";
import { Notice } from "./Notice";

type State = { ok?: boolean; error?: string };

/** Formulário com Server Action: estados de envio, sucesso e erro padronizados. */
export function ActionForm({ action, children, submit = "Salvar", className, resetOnSuccess = false }: {
  action: (prev: State, form: FormData) => Promise<State>; children: ReactNode; submit?: string; className?: string; resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(async (prev: State, form: FormData) => {
    const r = await action(prev, form);
    return { ...r, ts: Date.now() } as State;
  }, {});
  return (
    <form
      action={formAction} className={className ?? "space-y-4"}
      ref={(el) => { if (el && resetOnSuccess && state.ok) el.reset(); }}
    >
      {children}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.ok && <Notice kind="ok">Salvo.</Notice>}
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : submit}</Button>
    </form>
  );
}
