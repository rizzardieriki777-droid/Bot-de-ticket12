export const POLICY_VERSION = "2026-11";

export type ConsentKind = "health_data" | "ai_processing" | "location" | "progress_photos" | "medication_context";

export const CONSENT_DEFS: { kind: ConsentKind; required: boolean; label: string; description: string }[] = [
  { kind: "health_data", required: true, label: "Tratamento de dados de saúde e corporais",
    description: "Necessário para o app funcionar: peso, medidas, alimentação, hidratação e atividades são dados sensíveis (LGPD, art. 11). Ficam protegidos por controle de acesso por usuário e você pode exportá-los ou excluí-los quando quiser." },
  { kind: "ai_processing", required: false, label: "Usar a Zennvy AI com meus dados",
    description: "Permite enviar ao Google Gemini, apenas durante uma conversa ou análise, o contexto que você autorizar (metas, registros recentes). Sem isto a IA responde sem conhecer seu perfil." },
  { kind: "medication_context", required: false, label: "Incluir meus medicamentos no contexto da IA",
    description: "A IA poderá considerar apetite, hidratação e alimentação em relação ao medicamento que você informou. Ela nunca prescreve, altera doses ou recomenda interrupção." },
  { kind: "location", required: false, label: "Usar minha localização nas atividades",
    description: "Necessário para corrida e caminhada com GPS. O navegador ainda pedirá permissão a cada dispositivo. O trajeto só é salvo se você confirmar." },
  { kind: "progress_photos", required: false, label: "Guardar fotos de progresso e refeições",
    description: "As imagens ficam em armazenamento privado, acessíveis apenas por você." },
];
