import { db, localDate } from "./db";
import { addDays } from "@/lib/dates";
import { loadRecipes } from "./db";
import { consumed } from "./lib/data";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const PRIMARY = (import.meta.env.VITE_GEMINI_MODEL as string | undefined) || "gemini-3.5-flash";
const CHAIN = [PRIMARY, "gemini-flash-latest", "gemini-3.5-flash-lite"];

export class AiError extends Error {}

export async function getKey(): Promise<string> {
  const p = await db.profile.get(1);
  return p?.geminiKey?.trim() || (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || "";
}

interface Part { text?: string; inlineData?: { mimeType: string; data: string } }
interface Content { role: "user" | "model"; parts: Part[] }

async function generate(body: object): Promise<string> {
  const key = await getKey();
  if (!key) throw new AiError("Chave do Gemini não configurada. Cole a chave em Configurações → Zennvy AI.");
  let last = "Falha ao consultar a IA.";
  for (const model of CHAIN) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${BASE}/${model}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
        if (res.status === 400 || res.status === 401 || res.status === 403) { const j = await res.json().catch(() => ({})); throw new AiError(res.status === 400 ? `Pedido recusado pela IA: ${j?.error?.message ?? "inválido"}` : "Chave do Gemini inválida ou sem permissão."); }
        if (res.status === 429 || res.status === 503 || res.status === 404) { last = res.status === 429 ? "Limite de uso da IA atingido. Tente em instantes." : "IA temporariamente indisponível."; if (res.status !== 503) break; await new Promise((r) => setTimeout(r, 1200)); continue; }
        if (!res.ok) { last = `Erro ${res.status} da IA.`; break; }
        const j = await res.json();
        const text = (j.candidates?.[0]?.content?.parts as Part[] | undefined)?.map((p) => p.text ?? "").join("").trim();
        if (!text) { last = j.promptFeedback?.blockReason ? "A IA recusou este conteúdo." : "Resposta vazia da IA."; break; }
        return text;
      } catch (e) {
        if (e instanceof AiError) throw e;
        last = "Sem conexão com a IA. Verifique a internet.";
        break;
      }
    }
  }
  throw new AiError(last);
}

export const SYSTEM = `Você é a Zennvy AI, assistente de fitness e nutrição do aplicativo ZENNVY. Responda em português do Brasil, de forma objetiva e acolhedora.
REGRAS OBRIGATÓRIAS:
- Você NÃO substitui médicos nem nutricionistas. Nunca diagnostique, nunca prescreva dietas, medicamentos ou doses, nunca recomende iniciar, alterar ou interromper medicamentos (inclusive tirzepatida/Mounjaro). Diante de dúvidas médicas, oriente procurar o profissional responsável.
- Calorias, macronutrientes e gasto energético são ESTIMATIVAS. Diga isso e mostre os cálculos quando fizer contas.
- Use apenas os números do CONTEXTO fornecido pelo app (dados reais do usuário). Nunca invente medições, valores de rótulos ou históricos. Se faltar dado, diga o que falta.
- Peso, altura e medidas não definem sozinhos quanto alguém deve comer: não dê limites universais nem quantidades máximas como prescrição; ofereça simulações e faixas ilustrativas com ressalvas.
- Se o usuário tem acompanhamento nutricional, priorize as metas do profissional.
- Para receitas, só recomende as receitas do catálogo fornecido no contexto (ou diga que sugere uma ideia livre, sem valores exatos).`;

export async function buildContext(opts: { includeRecipes?: boolean } = {}): Promise<string> {
  const p = await db.profile.get(1);
  if (!p || !p.consentAi) return "O usuário NÃO autorizou compartilhar dados do perfil. Responda de forma geral e peça que ative em Configurações se quiser respostas personalizadas.";
  const today = localDate();
  const [ms, es, ws, acts] = await Promise.all([db.measurements.orderBy("date").toArray(), db.entries.where("date").aboveOrEqual(addDays(today, -6)).toArray(), db.water.where("date").aboveOrEqual(addDays(today, -6)).toArray(), db.activities.orderBy("started_at").reverse().limit(5).toArray()]);
  const weight = [...ms].reverse().find((m) => m.weightKg != null)?.weightKg ?? p.startWeightKg;
  const tm = consumed(es.filter((e) => e.date === today));
  const days = new Set(es.filter((e) => e.status === "consumed").map((e) => e.date));
  const avgKcal = days.size ? Math.round(es.filter((e) => e.status === "consumed").reduce((a, e) => a + e.kcal, 0) / days.size) : null;
  const wDays = new Set(ws.map((w) => w.date)); const avgWater = wDays.size ? Math.round(ws.reduce((a, w) => a + w.ml, 0) / wDays.size) : null;
  const age = Math.floor((Date.now() - new Date(p.birthDate).getTime()) / 31_557_600_000);
  const ctx: Record<string, unknown> = {
    perfil: { idade: age, sexo: p.sex, altura_cm: p.heightCm, peso_atual_kg: weight, peso_inicial_kg: p.startWeightKg, peso_desejado_kg: p.goalWeightKg, objetivo: p.objective, nivel_atividade: p.activityLevel, restricoes: p.restrictions, acompanhamento_nutricional: p.followup },
    metas_diarias: p.goals ? { ...p.goals, observacao: p.goals.source === "estimated" ? "metas ESTIMADAS pelo app (Mifflin-St Jeor)" : p.goals.source === "professional" ? "metas definidas por profissional" : "metas definidas pelo usuário" } : "não definidas",
    hoje: { consumido: { kcal: Math.round(tm.kcal), proteina_g: Math.round(tm.protein), carbo_g: Math.round(tm.carbs), gordura_g: Math.round(tm.fat) }, agua_ml: ws.filter((w) => w.date === today).reduce((a, w) => a + w.ml, 0), meta_agua_ml: p.waterGoalMl, refeicoes: es.filter((e) => e.date === today).map((e) => `${e.meal}: ${e.name} (${Math.round(e.kcal)} kcal${e.isEstimate ? ", estimativa" : ""}${e.status === "planned" ? ", planejado" : ""})`) },
    ultimos_7_dias: { media_kcal_dias_com_registro: avgKcal, dias_com_registro_alimentar: days.size, media_agua_ml: avgWater },
    atividades_recentes: acts.map((a) => ({ tipo: a.type, data: a.started_at.slice(0, 10), km: Math.round(Number(a.distance_m) / 10) / 100, min: Math.round(a.duration_s / 60), kcal_estimadas: a.kcal_estimated, ganho_elevacao_m: a.elevation_gain_m })),
    pesagens_recentes: ms.filter((m) => m.weightKg != null).slice(-6).map((m) => ({ data: m.date, kg: m.weightKg })),
  };
  if (p.consentMedication && (p.usesTirzepatide || p.otherMeds)) ctx.medicamentos_informados_pelo_usuario = { tirzepatida: p.usesTirzepatide ? `sim (dose informada pelo usuário: ${p.tirzepatideDose || "não informada"})` : "não", outros: p.otherMeds || "nenhum" };
  if (opts.includeRecipes) ctx.catalogo_de_receitas = (await loadRecipes()).map((r) => ({ nome: r.title, categoria: r.category, kcal_porcao: Math.round(r.kcal_serving), proteina_g: r.protein_g, carbo_g: r.carbs_g, gordura_g: r.fat_g, minutos: r.prep_minutes, ingredientes: r.ingredient_names }));
  return `CONTEXTO REAL DO APP (JSON):\n${JSON.stringify(ctx)}`;
}

export async function chat(history: { role: "user" | "assistant"; content: string }[]): Promise<string> {
  const last = history.at(-1)?.content ?? "";
  const ctx = await buildContext({ includeRecipes: /receita|prepar|cozinh|substitu/i.test(last) });
  const contents: Content[] = history.slice(-12).map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] }));
  return generate({ systemInstruction: { parts: [{ text: `${SYSTEM}\n\n${ctx}` }] }, contents, generationConfig: { temperature: 0.5, maxOutputTokens: 1500 } });
}

/** Reduz a imagem (máx. 1280 px) e devolve base64 JPEG — economiza dados e privacidade de metadados (EXIF). */
export async function imageToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.85);
  return { data: url.split(",")[1]!, mimeType: "image/jpeg" };
}

const N = { type: "NUMBER", nullable: true } as const;
export interface LabelResult { name: string | null; brand: string | null; per: "100g" | "100ml" | "porcao" | null; serving_size: number | null; kcal: number | null; protein: number | null; carbs: number | null; sugars: number | null; fat: number | null; saturated_fat: number | null; fiber: number | null; sodium_mg: number | null; confidence: "baixa" | "media" | "alta"; notes: string | null }
export interface MealResult { items: { name: string; grams: number | null; kcal: number; protein: number; carbs: number; fat: number; fiber: number | null }[]; explanation: string; confidence: "baixa" | "media" | "alta" }

export async function analyzeLabel(img: { data: string; mimeType: string }): Promise<LabelResult> {
  const text = await generate({
    systemInstruction: { parts: [{ text: "Você extrai dados de tabelas nutricionais de fotos de rótulos. Transcreva EXATAMENTE o que está impresso. Se um campo não estiver legível ou não existir, use null. Não estime nem complete valores. Em 'per' informe a base da coluna usada (100g, 100ml ou porcao)." }] },
    contents: [{ role: "user", parts: [{ text: "Extraia a tabela nutricional deste rótulo. Prefira a coluna por 100 g/ml; se só houver por porção, use 'porcao' e informe o tamanho da porção em g/ml em serving_size." }, { inlineData: img }] }],
    generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { name: { type: "STRING", nullable: true }, brand: { type: "STRING", nullable: true }, per: { type: "STRING", enum: ["100g", "100ml", "porcao"], nullable: true }, serving_size: N, kcal: N, protein: N, carbs: N, sugars: N, fat: N, saturated_fat: N, fiber: N, sodium_mg: N, confidence: { type: "STRING", enum: ["baixa", "media", "alta"] }, notes: { type: "STRING", nullable: true } }, required: ["confidence"] } },
  });
  return JSON.parse(text) as LabelResult;
}

export async function analyzeMeal(img: { data: string; mimeType: string }, hint: string): Promise<MealResult> {
  const text = await generate({
    systemInstruction: { parts: [{ text: `${SYSTEM}\nTarefa: estimar os alimentos de uma foto de refeição. Liste cada alimento visível com gramas ESTIMADAS e macros ESTIMADOS. Em 'explanation' explique em português como estimou as porções (referências visuais) e deixe claro que são estimativas com margem de erro. Se não for comida, devolva items vazio.` }] },
    contents: [{ role: "user", parts: [{ text: `Analise esta refeição.${hint ? ` Observação do usuário: ${hint}` : ""}` }, { inlineData: img }] }],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { items: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, grams: N, kcal: { type: "NUMBER" }, protein: { type: "NUMBER" }, carbs: { type: "NUMBER" }, fat: { type: "NUMBER" }, fiber: N }, required: ["name", "kcal", "protein", "carbs", "fat"] } }, explanation: { type: "STRING" }, confidence: { type: "STRING", enum: ["baixa", "media", "alta"] } }, required: ["items", "explanation", "confidence"] } },
  });
  return JSON.parse(text) as MealResult;
}
