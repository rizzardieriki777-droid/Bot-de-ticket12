import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-black">Crie sua conta</h1>
      <p className="mb-6 text-sm text-muted">Em poucos minutos você monta seu perfil e começa a acompanhar tudo em um só lugar.</p>
      <AuthForm mode="signup" />
      <p className="mt-6 text-center text-sm text-muted">
        Já tem conta? <Link href="/login" className="font-semibold text-fg underline">Entrar</Link>
      </p>
    </>
  );
}
