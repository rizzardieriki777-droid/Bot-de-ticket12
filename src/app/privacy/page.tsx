import type { Metadata } from "next";
import Link from "next/link";
import { POLICY_VERSION } from "@/modules/auth/consent";

export const metadata: Metadata = { title: "Política de Privacidade" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-12 text-[15px] leading-relaxed">
      <Link href="/" className="text-sm text-muted underline">← Voltar</Link>
      <h1 className="text-3xl font-black">Política de Privacidade</h1>
      <p className="text-sm text-muted">Versão {POLICY_VERSION}. Modelo de trabalho: revise com assessoria jurídica antes do lançamento comercial.</p>
      <h2 className="text-lg font-bold">Dados que tratamos</h2>
      <p>Cadastro (nome, e-mail), perfil corporal (idade, sexo, altura, peso, medidas), alimentação, hidratação, atividades (incluindo trajeto de GPS, se você salvar), fotos de progresso e informações sobre medicamentos que você optar por informar. Dados de saúde são dados pessoais sensíveis (LGPD, art. 11) e só são tratados com o seu consentimento.</p>
      <h2 className="text-lg font-bold">Finalidade</h2>
      <p>Operar o aplicativo, calcular metas e estimativas, exibir seu histórico e, se você autorizar, contextualizar respostas da Zennvy AI.</p>
      <h2 className="text-lg font-bold">Zennvy AI e Google Gemini</h2>
      <p>Quando você usa a IA e autoriza o uso dos seus dados, o conteúdo da conversa e o contexto selecionado são enviados à API do Google Gemini para gerar a resposta. A chave da API fica apenas no servidor. Você pode revogar essa autorização a qualquer momento nas configurações.</p>
      <h2 className="text-lg font-bold">Seus direitos</h2>
      <p>Acessar, corrigir, exportar e excluir seus dados, e revogar consentimentos, em Configurações → Privacidade. A exclusão da conta remove perfil, registros, atividades, mensagens da IA e fotos.</p>
      <h2 className="text-lg font-bold">Segurança</h2>
      <p>Isolamento por usuário no banco de dados (RLS), armazenamento privado para fotos, transporte criptografado e chaves de serviço restritas ao servidor.</p>
      <h2 className="text-lg font-bold">Aviso de saúde</h2>
      <p>O ZENNVY fornece estimativas e informações gerais. Não faz diagnóstico, não prescreve dietas, medicamentos ou doses e não substitui médicos ou nutricionistas.</p>
    </main>
  );
}
