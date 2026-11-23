import type { Metadata } from "next";
import { DeleteMeasurement } from "@/components/body/MeasurementRow";
import { PhotoGrid } from "@/components/body/PhotoGrid";
import { PhotoUploader } from "@/components/body/PhotoUploader";
import { TrendChart } from "@/components/charts/TrendChart";
import { RangeTabs, parseRange } from "@/components/RangeTabs";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { shortDayLabel, todayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { addMeasurement } from "@/modules/profile/actions";
import { compareSinceStart, compareWithPast, type MetricKey } from "@/modules/profile/compare";
import { currentWeight, getMeasurements, getProfile } from "@/modules/profile/queries";
import { MEASURE_FIELDS } from "@/modules/profile/types";

export const metadata: Metadata = { title: "Evolução corporal" };

const fmt = (n: number | null, d = 1) => (n == null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: d }));
const signed = (n: number | null) => (n == null ? "—" : `${n > 0 ? "+" : ""}${fmt(n)}`);

export default async function BodyPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range, [30, 90, 365, 3650], 90);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const profile = (await getProfile(supabase, user!.id))!;
  const today = todayIn(profile.timezone);
  const [measurements, photosRes, consentRes] = await Promise.all([
    getMeasurements(supabase, user!.id),
    supabase.from("progress_photos").select("id,storage_path,taken_on,angle").eq("user_id", user!.id).order("taken_on", { ascending: false }).limit(24),
    supabase.from("consents").select("granted").eq("user_id", user!.id).eq("kind", "progress_photos").maybeSingle(),
  ]);
  const photoRows = (photosRes.data ?? []) as { id: string; storage_path: string; taken_on: string; angle: string }[];
  const signed_ = photoRows.length ? (await supabase.storage.from("progress-photos").createSignedUrls(photoRows.map((p) => p.storage_path), 3600)).data ?? [] : [];
  const photos = photoRows.map((p, i) => ({ id: p.id, taken_on: p.taken_on, angle: p.angle, url: signed_[i]?.signedUrl ?? "" })).filter((p) => p.url);
  const photosAllowed = Boolean(consentRes.data?.granted);

  const cutoff = new Date(`${today}T12:00:00Z`).getTime() - range * 86_400_000;
  const weightPts = [...measurements].reverse().filter((m) => m.weight_kg != null && new Date(`${m.measured_on}T12:00:00Z`).getTime() >= cutoff)
    .map((m) => ({ label: shortDayLabel(m.measured_on), value: Number(m.weight_kg) }));
  const keys: MetricKey[] = ["weight_kg", ...MEASURE_FIELDS.map((f) => f.key)];
  const labels: Record<string, string> = { weight_kg: "Peso (kg)", ...Object.fromEntries(MEASURE_FIELDS.map((f) => [f.key, `${f.label} (cm)`])) };
  const since = compareSinceStart(measurements, keys);
  const w30 = compareWithPast(measurements, "weight_kg", today, 30);
  const w90 = compareWithPast(measurements, "weight_kg", today, 90);
  const weight = currentWeight(measurements, profile);

  return (
    <div className="space-y-6">
      <PageHeader title="Evolução corporal" subtitle="Pesagens, medidas e fotos privadas. Tudo vem dos seus registros." />

      <Card>
        <SectionTitle action={<RangeTabs base="/body" current={range} options={[{ days: 30, label: "30d" }, { days: 90, label: "90d" }, { days: 365, label: "1 ano" }, { days: 3650, label: "Tudo" }]} />}>Peso</SectionTitle>
        <TrendChart data={weightPts} unit="kg" decimals={1} domainPadding goal={profile.goal_weight_kg != null ? Number(profile.goal_weight_kg) : null} height={220} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle>Novo registro</SectionTitle>
          <ActionForm action={addMeasurement} submit="Registrar" resetOnSuccess>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data" htmlFor="measured_on"><Input id="measured_on" name="measured_on" type="date" defaultValue={today} max={today} required /></Field>
              <Field label="Peso (kg)" htmlFor="weight_kg"><Input id="weight_kg" name="weight_kg" inputMode="decimal" placeholder={weight ? String(weight) : ""} /></Field>
              {MEASURE_FIELDS.map((f) => <Field key={f.key} label={`${f.label} (cm)`} htmlFor={f.key}><Input id={f.key} name={f.key} inputMode="decimal" /></Field>)}
            </div>
            <Field label="Nota" htmlFor="note"><Textarea id="note" name="note" maxLength={500} className="min-h-16" /></Field>
          </ActionForm>
        </Card>

        <Card>
          <SectionTitle>Comparação</SectionTitle>
          {measurements.length < 2 ? (
            <EmptyState title="Registre ao menos duas vezes" description="Com dois ou mais registros você vê quanto mudou desde o início." />
          ) : (
            <>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[11px] uppercase tracking-wider text-muted"><th className="pb-2">Métrica</th><th className="pb-2 text-right">Início</th><th className="pb-2 text-right">Atual</th><th className="pb-2 text-right">Δ</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {since.filter((s) => s.latest != null).map((s) => (
                    <tr key={s.key}><td className="py-2 font-medium">{labels[s.key]}</td><td className="tnum py-2 text-right text-muted">{fmt(s.first)}</td><td className="tnum py-2 text-right">{fmt(s.latest)}</td><td className="tnum py-2 text-right font-bold">{signed(s.delta)}</td></tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                {([["Últimos 30 dias", w30], ["Últimos 90 dias", w90]] as const).map(([t, c]) => (
                  <div key={t} className="rounded-xl bg-surface-2 p-3"><p className="text-[11px] font-bold uppercase tracking-wider text-muted">{t}</p><p className="tnum mt-1 text-xl font-black">{c.delta != null ? `${signed(c.delta)} kg` : "—"}</p>{c.pastOn && <p className="text-xs text-muted">vs. {new Date(`${c.pastOn}T12:00:00Z`).toLocaleDateString("pt-BR")}</p>}</div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card>
        <SectionTitle>Fotos de progresso</SectionTitle>
        {photosAllowed && user ? <div className="mb-4"><PhotoUploader userId={user.id} today={today} /></div> : <Notice className="mb-4">Para guardar fotos, ative “Guardar fotos de progresso” em Configurações → Privacidade. As imagens ficam em armazenamento privado.</Notice>}
        <PhotoGrid photos={photos} />
      </Card>

      <Card>
        <SectionTitle>Histórico</SectionTitle>
        <ul className="divide-y divide-line text-sm">
          {measurements.slice(0, 40).map((m) => {
            const extras = MEASURE_FIELDS.filter((f) => m[f.key] != null).map((f) => `${f.label} ${fmt(Number(m[f.key]))}`);
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div><p className="font-semibold">{new Date(`${m.measured_on}T12:00:00Z`).toLocaleDateString("pt-BR")}{m.weight_kg != null && <span className="tnum ml-3">{fmt(Number(m.weight_kg))} kg</span>}</p>{(extras.length > 0 || m.note) && <p className="text-xs text-muted">{[...extras, m.note].filter(Boolean).join(" · ")}</p>}</div>
                <DeleteMeasurement id={m.id} />
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
