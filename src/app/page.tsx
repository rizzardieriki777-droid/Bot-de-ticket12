import { redirect } from "next/navigation";
import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { LinkButton } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

const features = [
  ["Zennvy Move", "Corrida, caminhada e esteira com GPS filtrado, elevação sem ruído e parciais por km."],
  ["Zennvy Food", "Biblioteca nutricional pesquisável por nome, marca ou código de barras, com fonte e data de cada dado."],
  ["Zennvy Recipes", "Receitas fit com valores nutricionais por porção, ajustáveis e filtráveis."],
  ["Zennvy AI", "Lê rótulos e refeições por foto e responde com base nas metas que você autorizar."],
];

export default async function Home() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) redirect("/dashboard");
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-8">
      <nav className="flex items-center justify-between">
        <ZennvyLogo />
        <div className="flex gap-2">
          <LinkButton href="/login" variant="ghost" size="sm">Entrar</LinkButton>
          <LinkButton href="/signup" size="sm">Começar</LinkButton>
        </div>
      </nav>
      <section className="my-auto py-20">
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.3em] text-accent">Fitness · Nutrição · Performance</p>
        <h1 className="max-w-3xl text-5xl font-black leading-[0.95] tracking-tight sm:text-7xl">
          Seu corpo em movimento. <span className="bg-brand px-2 text-ink">Medido de verdade.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Treinos com GPS, diário alimentar, hidratação e evolução corporal — com uma IA que conhece o seu histórico e diz quando algo é estimativa.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <LinkButton href="/signup" size="lg">Criar conta grátis</LinkButton>
          <LinkButton href="/login" variant="secondary" size="lg">Já tenho conta</LinkButton>
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        {features.map(([t, d]) => (
          <div key={t} className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-black">{t}</h2>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>
      <footer className="mt-12 flex gap-4 text-xs text-muted">
        <a href="/privacy" className="underline">Privacidade</a>
        <a href="/terms" className="underline">Termos</a>
        <span>O ZENNVY não substitui profissionais de saúde.</span>
      </footer>
    </main>
  );
}
