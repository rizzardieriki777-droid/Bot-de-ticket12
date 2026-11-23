"use client";

import { useActionState, useState } from "react";
import clsx from "clsx";
import { completeOnboarding, type OnboardingState } from "@/modules/profile/onboarding-actions";
import { ACTIVITY_LEVELS } from "@/modules/nutrition/energy";
import { CONSENT_DEFS } from "@/modules/auth/consent";
import { MEASURE_FIELDS } from "@/modules/profile/types";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

const STEPS = ["Você", "Peso e metas", "Medidas", "Saúde", "Privacidade"] as const;
const STEP_OF_FIELD: Record<string, number> = {
  name: 0, birth_date: 0, sex: 0, height_cm: 0,
  weight_kg: 1, start_weight_kg: 1, goal_weight_kg: 1, objective: 1, activity_level: 1,
  waist_cm: 2, abdomen_cm: 2, hip_cm: 2, chest_cm: 2, arm_cm: 2, thigh_cm: 2, calf_cm: 2,
  consent: 4,
};

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, {});
  const [step, setStep] = useState(0);
  const [tirz, setTirz] = useState(false);
  const [stepErr, setStepErr] = useState<string | null>(null);
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "America/Sao_Paulo";

  // Se o servidor rejeitar um campo, leva o usuário à etapa correspondente.
  const [lastErr, setLastErr] = useState<OnboardingState | null>(null);
  if (state.error && state !== lastErr) {
    setLastErr(state);
    const s = state.field ? STEP_OF_FIELD[state.field] : undefined;
    if (s != null && s !== step) setStep(s);
  }

  function next(e: React.MouseEvent<HTMLButtonElement>) {
    const form = e.currentTarget.form!;
    const section = form.querySelector<HTMLElement>(`[data-step="${step}"]`)!;
    const invalid = [...section.querySelectorAll<HTMLInputElement>("input,select,textarea")].find((el) => !el.checkValidity());
    if (invalid) { invalid.reportValidity(); setStepErr("Preencha os campos obrigatórios desta etapa."); return; }
    setStepErr(null);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hide = (i: number) => clsx(step !== i && "hidden");

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="timezone" value={tz} />
      <ol className="flex gap-1.5" aria-label="Etapas">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <div className={clsx("h-1.5 rounded-full transition", i <= step ? "bg-brand" : "bg-surface-2")} />
            <span className={clsx("mt-1.5 block text-[11px] font-semibold uppercase tracking-wider", i === step ? "text-fg" : "text-muted")}>{s}</span>
          </li>
        ))}
      </ol>

      <section data-step="0" className={clsx("space-y-4", hide(0))}>
        <h2 className="text-2xl font-black">Vamos nos conhecer</h2>
        <Field label="Nome" htmlFor="name"><Input id="name" name="name" defaultValue={defaultName} required maxLength={80} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data de nascimento" htmlFor="birth_date" hint="A idade é calculada automaticamente.">
            <Input id="birth_date" name="birth_date" type="date" required max={new Date().toISOString().slice(0, 10)} />
          </Field>
          <Field label="Sexo" htmlFor="sex" hint="Usado só em estimativas fisiológicas.">
            <Select id="sex" name="sex" defaultValue="unspecified">
              <option value="female">Feminino</option><option value="male">Masculino</option><option value="unspecified">Prefiro não informar</option>
            </Select>
          </Field>
        </div>
        <Field label="Altura (cm)" htmlFor="height_cm"><Input id="height_cm" name="height_cm" inputMode="decimal" required placeholder="170" /></Field>
      </section>

      <section data-step="1" className={clsx("space-y-4", hide(1))}>
        <h2 className="text-2xl font-black">Peso e objetivo</h2>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Peso atual (kg)" htmlFor="weight_kg"><Input id="weight_kg" name="weight_kg" inputMode="decimal" required /></Field>
          <Field label="Peso inicial (kg)" htmlFor="start_weight_kg" hint="Vazio = atual"><Input id="start_weight_kg" name="start_weight_kg" inputMode="decimal" /></Field>
          <Field label="Peso desejado (kg)" htmlFor="goal_weight_kg"><Input id="goal_weight_kg" name="goal_weight_kg" inputMode="decimal" /></Field>
        </div>
        <Field label="Objetivo principal" htmlFor="objective">
          <Select id="objective" name="objective" defaultValue="lose">
            <option value="lose">Emagrecer</option><option value="maintain">Manter o peso</option><option value="gain">Ganhar massa / peso</option>
          </Select>
        </Field>
        <Field label="Nível de atividade" htmlFor="activity_level">
          <Select id="activity_level" name="activity_level" defaultValue="light">
            {ACTIVITY_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </Select>
        </Field>
        <Field label="Seus objetivos pessoais" htmlFor="personal_goals" hint="Opcional."><Textarea id="personal_goals" name="personal_goals" maxLength={500} /></Field>
      </section>

      <section data-step="2" className={clsx("space-y-4", hide(2))}>
        <h2 className="text-2xl font-black">Medidas corporais</h2>
        <p className="text-sm text-muted">Opcional, mas permite acompanhar mudanças que a balança não mostra. Em centímetros.</p>
        <div className="grid grid-cols-2 gap-3">
          {MEASURE_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} htmlFor={f.key}><Input id={f.key} name={f.key} inputMode="decimal" /></Field>
          ))}
        </div>
      </section>

      <section data-step="3" className={clsx("space-y-4", hide(3))}>
        <h2 className="text-2xl font-black">Saúde e rotina</h2>
        <Notice>Estas informações só ajudam a contextualizar. O ZENNVY nunca prescreve medicamentos, doses ou dietas.</Notice>
        <Field label="Utiliza tirzepatida (Mounjaro)?" htmlFor="uses_tirzepatide">
          <Select id="uses_tirzepatide" name="uses_tirzepatide" defaultValue="no" onChange={(e) => setTirz(e.target.value === "yes")}>
            <option value="no">Não</option><option value="yes">Sim</option>
          </Select>
        </Field>
        {tirz && (
          <Field label="Dosagem informada pelo seu médico" htmlFor="tirzepatide_dose" hint="Texto livre, apenas registro. Ex.: 5 mg semanal.">
            <Input id="tirzepatide_dose" name="tirzepatide_dose" maxLength={80} />
          </Field>
        )}
        <Field label="Outros medicamentos" htmlFor="other_medications" hint="Opcional."><Input id="other_medications" name="other_medications" maxLength={300} /></Field>
        <Field label="Restrições alimentares" htmlFor="dietary_restrictions" hint="Separe por vírgula. Ex.: lactose, glúten."><Input id="dietary_restrictions" name="dietary_restrictions" maxLength={300} /></Field>
        <div className="grid gap-2">
          <Checkbox name="has_nutritional_followup" label="Faço acompanhamento nutricional" />
          <Checkbox name="practices_activity" label="Pratico atividades físicas" />
        </div>
      </section>

      <section data-step="4" className={clsx("space-y-3", hide(4))}>
        <h2 className="text-2xl font-black">Privacidade e consentimentos</h2>
        <p className="text-sm text-muted">Você controla cada permissão e pode alterá-las depois em Configurações.</p>
        {CONSENT_DEFS.map((c) => (
          <Checkbox key={c.kind} name={`consent_${c.kind}`} defaultChecked={c.required ? undefined : false} label={<>{c.label}{c.required && <span className="ml-1 text-danger">*</span>}</>} description={c.description} />
        ))}
        <p className="text-xs text-muted">* obrigatório para usar o aplicativo.</p>
      </section>

      {(state.error || stepErr) && <Notice kind="error">{state.error ?? stepErr}</Notice>}

      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Voltar</Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={next}>Continuar</Button>
        ) : (
          <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Concluir"}</Button>
        )}
      </div>
    </form>
  );
}
