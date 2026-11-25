import { useState } from "react";
import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { Button } from "../ds/Button";
import { Checkbox, Field, Input, Select, Textarea } from "../ds/Form";
import { Notice } from "../ds/Notice";
import { ACTIVITY_LEVELS, ageFromBirthDate, estimateGoals, estimateWaterGoalMl, type ActivityLevel, type Objective } from "@/modules/nutrition/energy";
import { db, localDate } from "../db";

const num = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(n) ? n : null; };
const STEPS = ["Você", "Peso e metas", "Medidas", "Saúde", "Privacidade"];

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState({ name: "", birth: "", sex: "unspecified", height: "", weight: "", startW: "", goalW: "", objective: "lose", level: "light", personal: "",
    waist: "", abdomen: "", hip: "", chest: "", arm: "", thigh: "", calf: "", tirz: "no", dose: "", other: "", restr: "", followup: false, practices: false, ai: true, med: false });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const text = (k: keyof typeof f) => ({ value: f[k] as string, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(k, e.target.value as never) });

  function validate(s: number): string | null {
    if (s === 0) { if (!f.name.trim()) return "Informe seu nome."; if (ageFromBirthDate(f.birth) == null) return "Informe uma data de nascimento válida."; const h = num(f.height); if (!h || h < 80 || h > 250) return "Altura entre 80 e 250 cm."; }
    if (s === 1) { const w = num(f.weight); if (!w || w < 25 || w > 400) return "Peso atual entre 25 e 400 kg."; }
    return null;
  }
  const next = () => { const e = validate(step); setErr(e); if (!e) setStep((s) => s + 1); };

  async function finish() {
    for (const s of [0, 1]) { const e = validate(s); if (e) { setErr(e); setStep(s); return; } }
    const age = ageFromBirthDate(f.birth)!, weight = num(f.weight)!, height = num(f.height)!;
    const plan = estimateGoals({ weightKg: weight, heightCm: height, age, sex: f.sex as never, level: f.level as ActivityLevel, objective: f.objective as Objective });
    await db.profile.put({
      id: 1, name: f.name.trim(), birthDate: f.birth, sex: f.sex as never, heightCm: height, startWeightKg: num(f.startW) ?? weight, goalWeightKg: num(f.goalW),
      objective: f.objective as Objective, activityLevel: f.level as ActivityLevel, goals: plan ? { kcal: plan.kcal, protein: plan.protein, carbs: plan.carbs, fat: plan.fat, source: "estimated" } : null,
      waterGoalMl: estimateWaterGoalMl(weight), restrictions: f.restr.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean), personalGoals: f.personal,
      followup: f.followup, practices: f.practices, usesTirzepatide: f.tirz === "yes", tirzepatideDose: f.dose, otherMeds: f.other,
      consentAi: f.ai, consentMedication: f.med, geminiKey: "", onboarded: true, createdAt: new Date().toISOString(),
    });
    await db.measurements.add({ date: localDate(), weightKg: weight, waist: num(f.waist), abdomen: num(f.abdomen), hip: num(f.hip), chest: num(f.chest), arm: num(f.arm), thigh: num(f.thigh), calf: num(f.calf), note: "Registro inicial" });
  }

  return (
    <main className="relative mx-auto min-h-dvh max-w-lg px-5 pb-10 pt-[max(1.5rem,calc(env(safe-area-inset-top)+1rem))]">
      
      <section className="relative mb-6 px-1 pt-4">
        <ZennvyLogo size={34} className="mb-10" />
        <p className="t-eyebrow flex items-center gap-2"><span className="zv-blade h-2.5 w-1.5 bg-lime" aria-hidden />Premium Health</p>
        <h1 className="t-display mt-3 text-[34px]">Seu corpo em movimento. <span className="text-accent">Medido de verdade.</span></h1>
        <p className="mt-3 max-w-[34ch] text-[15px] text-muted">Treinos com GPS, alimentação, água e evolução — tudo no seu celular, sem conta e sem servidor.</p>
      </section>
      <div className="zv-card zv-rise space-y-6 p-5">
        <ol className="flex gap-1.5">{STEPS.map((s, i) => (<li key={s} className="flex-1"><div className={`zv-blade-bar h-1.5 transition-colors duration-500 ${i <= step ? "bg-lime" : "bg-surface-3"}`} /><span className={`mt-2 block truncate text-[10px] font-semibold uppercase tracking-wider ${i === step ? "text-fg" : "text-faint"}`}>{s}</span></li>))}</ol>
        {step === 0 && <section className="space-y-4"><h2 className="t-title text-[22px]">Vamos nos conhecer</h2>
          <Field label="Nome" htmlFor="n"><Input id="n" {...text("name")} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Nascimento" htmlFor="b" hint="Idade calculada automaticamente."><Input id="b" type="date" max={localDate()} {...text("birth")} /></Field>
            <Field label="Sexo" htmlFor="s" hint="Só para estimativas fisiológicas."><Select id="s" {...text("sex")}><option value="female">Feminino</option><option value="male">Masculino</option><option value="unspecified">Prefiro não informar</option></Select></Field></div>
          <Field label="Altura (cm)" htmlFor="h"><Input id="h" inputMode="decimal" {...text("height")} /></Field></section>}
        {step === 1 && <section className="space-y-4"><h2 className="t-title text-[22px]">Peso e objetivo</h2>
          <div className="grid grid-cols-3 gap-3"><Field label="Atual (kg)" htmlFor="w"><Input id="w" inputMode="decimal" {...text("weight")} /></Field><Field label="Inicial (kg)" htmlFor="sw"><Input id="sw" inputMode="decimal" {...text("startW")} /></Field><Field label="Desejado (kg)" htmlFor="gw"><Input id="gw" inputMode="decimal" {...text("goalW")} /></Field></div>
          <Field label="Objetivo" htmlFor="o"><Select id="o" {...text("objective")}><option value="lose">Emagrecer</option><option value="maintain">Manter o peso</option><option value="gain">Ganhar massa / peso</option></Select></Field>
          <Field label="Nível de atividade" htmlFor="l"><Select id="l" {...text("level")}>{ACTIVITY_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></Field>
          <Field label="Objetivos pessoais" htmlFor="p"><Textarea id="p" {...text("personal")} /></Field></section>}
        {step === 2 && <section className="space-y-4"><h2 className="t-title text-[22px]">Medidas (cm)</h2><p className="text-sm text-muted">Opcional.</p>
          <div className="grid grid-cols-2 gap-3">{([["waist", "Cintura"], ["abdomen", "Abdômen"], ["hip", "Quadril"], ["chest", "Peito"], ["arm", "Braços"], ["thigh", "Coxas"], ["calf", "Panturrilhas"]] as const).map(([k, l]) => <Field key={k} label={l} htmlFor={k}><Input id={k} inputMode="decimal" {...text(k)} /></Field>)}</div></section>}
        {step === 3 && <section className="space-y-4"><h2 className="t-title text-[22px]">Saúde e rotina</h2><Notice>Apenas contexto. O ZENNVY nunca prescreve medicamentos, doses ou dietas.</Notice>
          <Field label="Utiliza tirzepatida (Mounjaro)?" htmlFor="t"><Select id="t" {...text("tirz")}><option value="no">Não</option><option value="yes">Sim</option></Select></Field>
          {f.tirz === "yes" && <Field label="Dosagem informada pelo seu médico" htmlFor="d" hint="Apenas registro."><Input id="d" {...text("dose")} /></Field>}
          <Field label="Outros medicamentos" htmlFor="om"><Input id="om" {...text("other")} /></Field>
          <Field label="Restrições alimentares" htmlFor="r" hint="Separe por vírgula."><Input id="r" {...text("restr")} /></Field>
          <Checkbox label="Faço acompanhamento nutricional" checked={f.followup} onChange={(e) => set("followup", e.target.checked)} />
          <Checkbox label="Pratico atividades físicas" checked={f.practices} onChange={(e) => set("practices", e.target.checked)} /></section>}
        {step === 4 && <section className="space-y-3"><h2 className="t-title text-[22px]">Privacidade</h2>
          <Notice kind="ok">Seus dados ficam <b>somente neste aparelho</b>. Não há conta nem servidor do ZENNVY. Você pode exportar ou apagar tudo em Configurações.</Notice>
          <Checkbox label="Permitir que a Zennvy AI use meu perfil e registros" description="O contexto que você autorizar é enviado ao Google Gemini apenas quando você conversa ou pede uma análise." checked={f.ai} onChange={(e) => set("ai", e.target.checked)} />
          <Checkbox label="Incluir meus medicamentos no contexto da IA" description="A IA nunca prescreve, altera doses ou recomenda interrupção." checked={f.med} onChange={(e) => set("med", e.target.checked)} /></section>}
        {err && <Notice kind="error">{err}</Notice>}
        <div className="flex justify-between"><Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Voltar</Button>{step < 4 ? <Button onClick={next}>Continuar</Button> : <Button onClick={finish}>Concluir</Button>}</div>
      </div>
    </main>
  );
}
