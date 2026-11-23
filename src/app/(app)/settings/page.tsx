import type { Metadata } from "next";
import { MedicationList } from "@/components/settings/MedicationList";
import { DeleteAccount } from "@/components/settings/DeleteAccount";
import { ActionForm } from "@/components/ui/ActionForm";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/modules/auth/actions";
import { CONSENT_DEFS } from "@/modules/auth/consent";
import { ACTIVITY_LEVELS } from "@/modules/nutrition/energy";
import { addMedication, recalcEstimatedGoals, saveConsents, updateGoals, updateProfile } from "@/modules/profile/actions";
import { getProfile } from "@/modules/profile/queries";
import { goalsFromProfile } from "@/modules/profile/types";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const profile = (await getProfile(supabase, user!.id))!;
  const [{ data: meds }, { data: consents }] = await Promise.all([
    supabase.from("medications").select("id,name,dose").eq("user_id", user!.id).order("created_at"),
    supabase.from("consents").select("kind,granted").eq("user_id", user!.id),
  ]);
  const granted = new Set(((consents ?? []) as { kind: string; granted: boolean }[]).filter((c) => c.granted).map((c) => c.kind));
  const goals = goalsFromProfile(profile);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Configurações" subtitle="Perfil, metas, medicamentos e privacidade." />

      <Card>
        <SectionTitle>Perfil</SectionTitle>
        <ActionForm action={updateProfile}>
          <input type="hidden" name="timezone" value={profile.timezone || tz} />
          <Field label="Nome" htmlFor="name"><Input id="name" name="name" defaultValue={profile.display_name ?? ""} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nascimento" htmlFor="birth_date"><Input id="birth_date" name="birth_date" type="date" defaultValue={profile.birth_date ?? ""} required /></Field>
            <Field label="Sexo" htmlFor="sex"><Select id="sex" name="sex" defaultValue={profile.sex ?? "unspecified"}><option value="female">Feminino</option><option value="male">Masculino</option><option value="unspecified">Prefiro não informar</option></Select></Field>
            <Field label="Altura (cm)" htmlFor="height_cm"><Input id="height_cm" name="height_cm" inputMode="decimal" defaultValue={profile.height_cm ?? ""} required /></Field>
            <Field label="Peso desejado (kg)" htmlFor="goal_weight_kg"><Input id="goal_weight_kg" name="goal_weight_kg" inputMode="decimal" defaultValue={profile.goal_weight_kg ?? ""} /></Field>
            <Field label="Objetivo" htmlFor="objective"><Select id="objective" name="objective" defaultValue={profile.objective ?? "maintain"}><option value="lose">Emagrecer</option><option value="maintain">Manter</option><option value="gain">Ganhar</option></Select></Field>
            <Field label="Nível de atividade" htmlFor="activity_level"><Select id="activity_level" name="activity_level" defaultValue={profile.activity_level ?? "light"}>{ACTIVITY_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></Field>
          </div>
          <Field label="Restrições alimentares" htmlFor="dietary_restrictions" hint="Separe por vírgula."><Input id="dietary_restrictions" name="dietary_restrictions" defaultValue={profile.dietary_restrictions.join(", ")} /></Field>
          <Field label="Objetivos pessoais" htmlFor="personal_goals"><Textarea id="personal_goals" name="personal_goals" defaultValue={profile.personal_goals ?? ""} /></Field>
          <div className="grid gap-2 sm:grid-cols-2">
            <Checkbox name="has_nutritional_followup" defaultChecked={profile.has_nutritional_followup} label="Faço acompanhamento nutricional" />
            <Checkbox name="practices_activity" defaultChecked={profile.practices_activity} label="Pratico atividades físicas" />
          </div>
        </ActionForm>
      </Card>

      <Card>
        <SectionTitle>Metas diárias</SectionTitle>
        <Notice className="mb-4">
          {goals?.source === "estimated" ? "Suas metas atuais são ESTIMADAS (Mifflin‑St Jeor + atividade). Se você tem nutricionista, informe as metas dele(a) e marque como “profissional”." : "Suas metas foram definidas por você ou por um profissional."}
        </Notice>
        <ActionForm action={updateGoals}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Field label="kcal" htmlFor="kcal"><Input id="kcal" name="kcal" inputMode="numeric" defaultValue={goals?.kcal ?? ""} required /></Field>
            <Field label="Proteína (g)" htmlFor="protein"><Input id="protein" name="protein" inputMode="numeric" defaultValue={goals?.protein ?? ""} required /></Field>
            <Field label="Carbo (g)" htmlFor="carbs"><Input id="carbs" name="carbs" inputMode="numeric" defaultValue={goals?.carbs ?? ""} required /></Field>
            <Field label="Gordura (g)" htmlFor="fat"><Input id="fat" name="fat" inputMode="numeric" defaultValue={goals?.fat ?? ""} required /></Field>
            <Field label="Água (ml)" htmlFor="water"><Input id="water" name="water" inputMode="numeric" defaultValue={profile.water_goal_ml} required /></Field>
          </div>
          <Field label="Origem das metas" htmlFor="source"><Select id="source" name="source" defaultValue={goals?.source === "professional" ? "professional" : "manual"}><option value="manual">Definidas por mim</option><option value="professional">Definidas por nutricionista/médico</option></Select></Field>
        </ActionForm>
        <form action={async () => { "use server"; await recalcEstimatedGoals(); }} className="mt-3">
          <Button variant="secondary" size="sm">Recalcular estimativa com meu peso atual</Button>
        </form>
      </Card>

      <Card>
        <SectionTitle>Medicamentos</SectionTitle>
        <Notice className="mb-4">Apenas registro informado por você. O ZENNVY nunca sugere, altera ou interrompe medicamentos ou doses.</Notice>
        <MedicationList items={(meds ?? []) as { id: string; name: string; dose: string | null }[]} />
        <ActionForm action={addMedication} submit="Adicionar" className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end" resetOnSuccess>
          <Field label="Tipo" htmlFor="kind"><Select id="kind" name="kind"><option value="tirzepatide">Tirzepatida</option><option value="other">Outro</option></Select></Field>
          <Field label="Nome" htmlFor="name"><Input id="name" name="name" defaultValue="Tirzepatida (Mounjaro)" required /></Field>
          <Field label="Dose informada" htmlFor="dose"><Input id="dose" name="dose" placeholder="ex.: 5 mg/semana" /></Field>
        </ActionForm>
      </Card>

      <Card>
        <SectionTitle>Privacidade e consentimentos</SectionTitle>
        <ActionForm action={saveConsents}>
          {CONSENT_DEFS.map((c) => (
            <Checkbox key={c.kind} name={`consent_${c.kind}`} defaultChecked={granted.has(c.kind)} label={c.label} description={c.description} />
          ))}
        </ActionForm>
      </Card>

      <Card>
        <SectionTitle>Seus dados</SectionTitle>
        <p className="mb-3 text-sm text-muted">Baixe uma cópia completa dos seus dados em JSON.</p>
        <LinkButton href="/api/account/export" variant="secondary" size="sm" prefetch={false}>Exportar meus dados</LinkButton>
      </Card>

      <Card>
        <SectionTitle>Conta</SectionTitle>
        <p className="mb-4 text-sm text-muted">{user!.email}</p>
        <form action={signOut} className="mb-6"><Button variant="secondary" size="sm">Sair</Button></form>
        <DeleteAccount />
      </Card>
    </div>
  );
}
