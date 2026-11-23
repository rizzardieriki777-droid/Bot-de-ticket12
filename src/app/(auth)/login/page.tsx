import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-2xl font-black">Bem-vindo de volta</h1>
      <p className="mb-6 text-sm text-muted">Entre para continuar sua evolução.</p>
      <AuthForm mode="login" next={sp.next} linkError={sp.error === "link"} />
      <p className="mt-6 text-center text-sm text-muted">
        Novo por aqui? <Link href="/signup" className="font-semibold text-fg underline">Criar conta</Link>
      </p>
    </>
  );
}
