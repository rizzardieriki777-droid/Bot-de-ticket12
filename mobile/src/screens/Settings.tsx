import { useEffect, useState } from "react";
import { loadCredits, type Credit } from "../ui";
import { Link } from "react-router-dom";
import { NAV } from "@/components/shell/nav";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, SectionTitle } from "@/components/ui/Card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { ACTIVITY_LEVELS, ageFromBirthDate, estimateGoals, estimateWaterGoalMl, type ActivityLevel, type Objective } from "@/modules/nutrition/energy";
import { db, type LocalProfile } from "../db";
import { currentWeight, exportAll, importAll, wipeAll } from "../lib/data";
import { useProfile } from "../lib/hooks";

export function More() {
  return (
    <div className="space-y-4"><PageHeader title="Mais" />
      <ul className="grid gap-2">{NAV.filter((n) => !n.primary).map(({ href, label, icon: Icon }) => <li key={href}><Link to={href} className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-4 font-semibold"><span className="grid size-9 place-items-center rounded-xl bg-brand"><Icon className="size-5" aria-hidden /></span>{label}</Link></li>)}</ul></div>
  );
}

export function Settings() {
  const p = useProfile();
  if (!p) return null;
  return <Form key={p.createdAt} p={p} />;
}

function Form({ p }: { p: LocalProfile }) {
  const [f, setF] = useState({ name: p.name, birth: p.birthDate, sex: p.sex, height: String(p.heightCm), goalW: p.goalWeightKg != null ? String(p.goalWeightKg) : "", objective: p.objective, level: p.activityLevel, restr: p.restrictions.join(", "), personal: p.personalGoals, followup: p.followup, practices: p.practices,
    kcal: String(p.goals?.kcal ?? ""), prot: String(p.goals?.protein ?? ""), carbs: String(p.goals?.carbs ?? ""), fat: String(p.goals?.fat ?? ""), water: String(p.waterGoalMl), source: p.goals?.source === "professional" ? "professional" : "manual",
    tirz: p.usesTirzepatide, dose: p.tirzepatideDose, other: p.otherMeds, ai: p.consentAi, med: p.consentMedication, key: p.geminiKey });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState("");
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const t = (k: keyof typeof f) => ({ value: f[k] as string, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(k, e.target.value as never) });
  const n = (s: string) => { const x = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(x) ? x : null; };
  const ok = (text: string) => setMsg({ ok: true, text }); const bad = (text: string) => setMsg({ ok: false, text });

  async function saveProfile() {
    const h = n(f.height); if (!f.name.trim()) return bad("Informe o nome."); if (ageFromBirthDate(f.birth) == null) return bad("Data de nascimento inválida."); if (!h || h < 80 || h > 250) return bad("Altura entre 80 e 250 cm.");
    await db.profile.update(1, { name: f.name.trim(), birthDate: f.birth, sex: f.sex, heightCm: h, goalWeightKg: n(f.goalW), objective: f.objective as Objective, activityLevel: f.level as ActivityLevel, restrictions: f.restr.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean), personalGoals: f.personal, followup: f.followup, practices: f.practices }); ok("Perfil salvo.");
  }
  async function saveGoals() {
    const k = n(f.kcal), pr = n(f.prot), c = n(f.carbs), g = n(f.fat), w = n(f.water);
    if (!k || k < 800 || k > 8000) return bad("Calorias entre 800 e 8000."); if (pr == null || c == null || g == null || pr < 0 || c < 0 || g < 0) return bad("Macros inválidos."); if (!w || w < 500 || w > 10000) return bad("Água entre 500 e 10000 ml.");
    await db.profile.update(1, { goals: { kcal: Math.round(k), protein: Math.round(pr), carbs: Math.round(c), fat: Math.round(g), source: f.source as "manual" | "professional" }, waterGoalMl: Math.round(w) }); ok("Metas salvas.");
  }
  async function recalc() {
    const weight = await currentWeight(); const age = ageFromBirthDate(p.birthDate);
    const plan = estimateGoals({ weightKg: weight, heightCm: p.heightCm, age, sex: p.sex, level: p.activityLevel, objective: p.objective }); if (!plan) return bad("Faltam dados para estimar.");
    await db.profile.update(1, { goals: { kcal: plan.kcal, protein: plan.protein, carbs: plan.carbs, fat: plan.fat, source: "estimated" }, waterGoalMl: estimateWaterGoalMl(weight) });
    setF((s) => ({ ...s, kcal: String(plan.kcal), prot: String(plan.protein), carbs: String(plan.carbs), fat: String(plan.fat), water: String(estimateWaterGoalMl(weight)), source: "manual" })); ok(`Metas estimadas: ${plan.kcal} kcal. ${plan.notes.join(" ")}`);
  }
  async function download() { const blob = new Blob([await exportAll()], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `zennvy-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href); }

  return (
    <div className="space-y-4"><PageHeader title="Perfil" subtitle="Dados, metas, privacidade e aparência — tudo salvo só neste aparelho." />
      {msg && <Notice kind={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
      <Card className="space-y-3"><SectionTitle>Aparência</SectionTitle>
        <Field label="Tema" htmlFor="theme"><Select id="theme" defaultValue={localStorage.getItem("zv.theme") ?? "dark"} onChange={(e) => { localStorage.setItem("zv.theme", e.target.value); if (e.target.value === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", e.target.value); }}><option value="dark">Escuro</option><option value="light">Claro</option><option value="system">Seguir o sistema</option></Select></Field></Card>
      <Card className="space-y-4"><SectionTitle>Perfil</SectionTitle>
        <Field label="Nome" htmlFor="n"><Input id="n" {...t("name")} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Nascimento" htmlFor="b"><Input id="b" type="date" {...t("birth")} /></Field><Field label="Sexo" htmlFor="s"><Select id="s" {...t("sex")}><option value="female">Feminino</option><option value="male">Masculino</option><option value="unspecified">Prefiro não informar</option></Select></Field><Field label="Altura (cm)" htmlFor="h"><Input id="h" inputMode="decimal" {...t("height")} /></Field><Field label="Peso desejado (kg)" htmlFor="g"><Input id="g" inputMode="decimal" {...t("goalW")} /></Field><Field label="Objetivo" htmlFor="o"><Select id="o" {...t("objective")}><option value="lose">Emagrecer</option><option value="maintain">Manter</option><option value="gain">Ganhar</option></Select></Field><Field label="Atividade" htmlFor="l"><Select id="l" {...t("level")}>{ACTIVITY_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></Field></div>
        <Field label="Restrições alimentares" htmlFor="r"><Input id="r" {...t("restr")} /></Field><Field label="Objetivos pessoais" htmlFor="pg"><Textarea id="pg" {...t("personal")} /></Field>
        <Checkbox label="Faço acompanhamento nutricional" checked={f.followup} onChange={(e) => set("followup", e.target.checked)} /><Checkbox label="Pratico atividades físicas" checked={f.practices} onChange={(e) => set("practices", e.target.checked)} /><Button onClick={saveProfile}>Salvar perfil</Button></Card>
      <Card className="space-y-4"><SectionTitle>Metas diárias</SectionTitle><Notice>{p.goals?.source === "estimated" ? "Metas ESTIMADAS (Mifflin‑St Jeor + atividade). Com nutricionista, informe as metas dele(a) e marque “profissional”." : "Metas definidas por você ou por um profissional."}</Notice>
        <div className="grid grid-cols-2 gap-3"><Field label="kcal" htmlFor="k"><Input id="k" inputMode="numeric" {...t("kcal")} /></Field><Field label="Proteína (g)" htmlFor="pr"><Input id="pr" inputMode="numeric" {...t("prot")} /></Field><Field label="Carbo (g)" htmlFor="c"><Input id="c" inputMode="numeric" {...t("carbs")} /></Field><Field label="Gordura (g)" htmlFor="gf"><Input id="gf" inputMode="numeric" {...t("fat")} /></Field><Field label="Água (ml)" htmlFor="w"><Input id="w" inputMode="numeric" {...t("water")} /></Field><Field label="Origem" htmlFor="src"><Select id="src" {...t("source")}><option value="manual">Definidas por mim</option><option value="professional">Nutricionista/médico</option></Select></Field></div>
        <div className="flex flex-wrap gap-2"><Button onClick={saveGoals}>Salvar metas</Button><Button variant="secondary" onClick={recalc}>Recalcular estimativa</Button></div></Card>
      <Card className="space-y-4"><SectionTitle>Medicamentos (apenas registro)</SectionTitle><Notice>O ZENNVY nunca sugere, altera ou interrompe medicamentos ou doses.</Notice>
        <Checkbox label="Utilizo tirzepatida (Mounjaro)" checked={f.tirz} onChange={(e) => set("tirz", e.target.checked)} />{f.tirz && <Field label="Dose informada pelo seu médico" htmlFor="d"><Input id="d" {...t("dose")} /></Field>}<Field label="Outros medicamentos" htmlFor="om"><Input id="om" {...t("other")} /></Field>
        <Button onClick={async () => { await db.profile.update(1, { usesTirzepatide: f.tirz, tirzepatideDose: f.dose, otherMeds: f.other }); ok("Medicamentos salvos."); }}>Salvar</Button></Card>
      <Card className="space-y-4"><SectionTitle>Zennvy AI e privacidade</SectionTitle>
        <Checkbox label="Permitir que a IA use meu perfil e registros" description="Enviado ao Google Gemini somente quando você usa a IA." checked={f.ai} onChange={(e) => set("ai", e.target.checked)} /><Checkbox label="Incluir medicamentos no contexto da IA" checked={f.med} onChange={(e) => set("med", e.target.checked)} />
        <Field label="Chave da API Gemini (opcional)" htmlFor="key" hint="Se vazio, usa a chave embutida no app. Fica só neste aparelho."><Input id="key" type="password" autoComplete="off" {...t("key")} /></Field>
        <Button onClick={async () => { await db.profile.update(1, { consentAi: f.ai, consentMedication: f.med, geminiKey: f.key.trim() }); ok("Preferências salvas."); }}>Salvar</Button></Card>
      <Card className="space-y-3"><SectionTitle>Seus dados</SectionTitle><p className="text-sm text-muted">Backup completo em JSON (sem a chave da IA). Use para trocar de aparelho.</p>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={download}>Exportar backup</Button><label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-line bg-surface-2 px-6 text-[15px] font-semibold">Importar backup<input type="file" accept="application/json" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; if (!window.confirm("Importar substitui os dados atuais. Continuar?")) return; try { await importAll(await file.text()); ok("Backup importado."); } catch (x) { bad((x as Error).message); } }} /></label></div></Card>
      <Card className="space-y-3"><SectionTitle>Apagar tudo</SectionTitle><Notice kind="warn">Remove permanentemente perfil, registros, atividades e conversas deste aparelho.</Notice><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder='Digite "APAGAR" para confirmar' aria-label="Confirmação" /><Button variant="danger" disabled={confirm !== "APAGAR"} onClick={wipeAll}>Apagar todos os dados</Button></Card>
      <Credits />
      <Card><SectionTitle>Sobre</SectionTitle><p className="text-sm text-muted">ZENNVY 0.1 · Dados de produtos: <a className="underline" href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> (ODbL). Mapas: © OpenStreetMap contributors. Elevação: Copernicus DEM via Open‑Meteo. O ZENNVY fornece estimativas e não substitui profissionais de saúde.</p></Card>
    </div>
  );
}

function Credits() {
  const [c, setC] = useState<Record<string, Credit>>({});
  useEffect(() => { void loadCredits().then(setC); }, []);
  const items = Object.entries(c);
  if (!items.length) return null;
  return (
    <Card><SectionTitle>Créditos das imagens</SectionTitle>
      <ul className="space-y-2 text-xs leading-relaxed text-muted">{items.map(([k, v]) => <li key={k}>{v.title}{v.artist ? ` — ${v.artist}` : ""} · {v.license}{v.page && <> · <a className="underline" href={v.page} target="_blank" rel="noreferrer">fonte</a></>}</li>)}</ul>
    </Card>
  );
}
