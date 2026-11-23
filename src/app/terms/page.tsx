import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Termos de Uso" };

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-12 text-[15px] leading-relaxed">
      <Link href="/" className="text-sm text-muted underline">← Voltar</Link>
      <h1 className="text-3xl font-black">Termos de Uso</h1>
      <p className="text-sm text-muted">Modelo de trabalho: revise com assessoria jurídica antes do lançamento comercial.</p>
      <p>O ZENNVY é uma ferramenta de acompanhamento pessoal. Calorias, macronutrientes, metas e gasto energético são <strong>estimativas</strong> e podem divergir de medições clínicas. Informações nutricionais de produtos vêm de fontes públicas e de usuários, podem conter erros ou estar desatualizadas — confira a embalagem.</p>
      <p>A Zennvy AI é um assistente automatizado e pode errar. Ela não substitui orientação médica ou nutricional, e nunca deve ser usada para decidir o início, a alteração ou a interrupção de medicamentos.</p>
      <p>Você é responsável por exercitar-se com segurança e por respeitar o trânsito e o ambiente ao usar o rastreamento por GPS.</p>
    </main>
  );
}
