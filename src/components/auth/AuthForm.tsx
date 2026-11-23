"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/modules/auth/actions";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

export function AuthForm({ mode, next, linkError }: { mode: "login" | "signup"; next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? signIn : signUp, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      {linkError && <Notice kind="error">Link inválido ou expirado. Entre novamente ou peça um novo link.</Notice>}
      {mode === "signup" && (
        <Field label="Nome" htmlFor="name"><Input id="name" name="name" autoComplete="name" required maxLength={80} /></Field>
      )}
      <Field label="E-mail" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required /></Field>
      <Field label="Senha" htmlFor="password" hint={mode === "signup" ? "Mínimo de 8 caracteres." : undefined}>
        <Input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required />
      </Field>
      {mode === "login" && <input type="hidden" name="next" value={next ?? ""} />}
      {mode === "signup" && (
        <Checkbox
          name="terms"
          label={<>Li e aceito os <Link href="/terms" className="underline">Termos</Link> e a <Link href="/privacy" className="underline">Política de Privacidade</Link></>}
        />
      )}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.message && <Notice kind="ok">{state.message}</Notice>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}
      </Button>
    </form>
  );
}
