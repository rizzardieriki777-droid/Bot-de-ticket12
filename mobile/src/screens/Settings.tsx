import { useEffect, useState } from "react";
import { ChevronDown, Database, Download, Flame, Info, Palette, Pill, ShieldCheck, Target, Trash2, Upload, UserRound } from "lucide-react";
import { IconTile, loadCredits, Segmented, type Credit } from "../ui";
import { Link } from "react-router-dom";
import { NAV } from "@/components/shell/nav";
import { Button, buttonClass } from "../ds/Button";
import { PageHeader, SectionHead } from "../ds/Card";
import { Checkbox, Field, Input, Select, Textarea } from "../ds/Form";
import { Notice } from "../ds/Notice";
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

  const age = ageFromBirthDate(p.birthDate);
  const OBJ: Record<string, string> = { lose: "Emagrecer", maintain: "Manter o peso", gain: "Ganhar massa" };
  const theme0 = (() => { try { return localStorage.getItem("zv.theme") ?? "dark"; } catch { return "dark"; } })();
  const [theme, setTheme] = useState(theme0);
  const applyTheme = (v: string) => { setTheme(v); try { localStorage.setItem("zv.theme", v); } catch { /* privado */ } if (v === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", v); };
  const [open, setOpen] = useState<string | null>(null);
  const G = (id: string) => ({ open: open === id, onToggle: () => { setOpen(open === id ? null : id); setMsg(null); } });
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 3200); return () => clearTimeout(t); }, [msg]);

  return (
    <div className="zv-stagger space-y-5">
      <header className="flex items-center gap-4 pt-1">
        <span className="grid size-[68px] shrink-0 place-items-center rounded-[20px] bg-lav text-[28px] font-bold text-ink t-display">{p.name.trim().charAt(0).toUpperCase()}</span>
        <div className="min-w-0">
          <p className="t-eyebrow">Perfil</p>
          <h1 className="t-display mt-1 truncate text-[26px]">{p.name}</h1>
          <p className="mt-1 text-[13px] text-muted">{[age != null && `${age} anos`, `${p.heightCm} cm`, OBJ[p.objective]].filter(Boolean).join(" · ")}</p>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2">
        {([["Meta diária", p.goals ? p.goals.kcal.toLocaleString("pt-BR") : "—", "kcal"], ["Água", (p.waterGoalMl / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }), "L"], ["Peso meta", p.goalWeightKg != null ? p.goalWeightKg.toLocaleString("pt-BR") : "—", p.goalWeightKg != null ? "kg" : ""]] as const).map(([l, v, u]) => (
          <div key={l} className="zv-card px-3 py-3"><p className="text-[11px] font-medium text-muted">{l}</p><p className="t-num mt-1.5 text-[19px]">{v}{u && <span className="t-unit ml-0.5 text-[10px]">{u}</span>}</p></div>))}
      </div>

      <section>
        <SectionHead title="Você" color="var(--zv-lav)" />
        <div className="zv-card zv-list overflow-hidden">
          <Group icon={UserRound} title="Dados pessoais" summary={[f.name || "—", age != null ? `${age} anos` : null, `${f.height} cm`].filter(Boolean).join(" · ")} {...G("me")}>
            <Field label="Nome" htmlFor="n"><Input id="n" {...t("name")} /></Field>
            <div className="grid grid-cols-2 gap-3"><Field label="Nascimento" htmlFor="b"><Input id="b" type="date" {...t("birth")} /></Field><Field label="Sexo" htmlFor="s"><Select id="s" {...t("sex")}><option value="female">Feminino</option><option value="male">Masculino</option><option value="unspecified">Prefiro não informar</option></Select></Field></div>
            <Field label="Altura (cm)" htmlFor="h"><Input id="h" inputMode="decimal" {...t("height")} /></Field>
            <Button onClick={saveProfile} className="w-full">Salvar dados</Button>
          </Group>
          <Group icon={Target} title="Objetivos" summary={`${OBJ[f.objective] ?? ""}${f.goalW ? ` · meta ${f.goalW} kg` : ""}`} {...G("goal")}>
            <div className="grid grid-cols-2 gap-3"><Field label="Peso desejado (kg)" htmlFor="g"><Input id="g" inputMode="decimal" {...t("goalW")} /></Field><Field label="Objetivo" htmlFor="o"><Select id="o" {...t("objective")}><option value="lose">Emagrecer</option><option value="maintain">Manter</option><option value="gain">Ganhar</option></Select></Field></div>
            <Field label="Nível de atividade" htmlFor="l"><Select id="l" {...t("level")}>{ACTIVITY_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></Field>
            <Field label="Restrições alimentares" htmlFor="r" hint="Separe por vírgula."><Input id="r" {...t("restr")} /></Field><Field label="Objetivos pessoais" htmlFor="pg"><Textarea id="pg" {...t("personal")} /></Field>
            <div className="zv-list"><Checkbox className="py-2.5" label="Faço acompanhamento nutricional" checked={f.followup} onChange={(e) => set("followup", e.target.checked)} /><Checkbox className="py-2.5" label="Pratico atividades físicas" checked={f.practices} onChange={(e) => set("practices", e.target.checked)} /></div>
            <Button onClick={saveProfile} className="w-full">Salvar objetivos</Button>
          </Group>
          <Group icon={Flame} title="Metas diárias" summary={p.goals ? `${p.goals.kcal.toLocaleString("pt-BR")} kcal · P ${p.goals.protein} · C ${p.goals.carbs} · G ${p.goals.fat}${p.goals.source === "estimated" ? " · estimadas" : p.goals.source === "professional" ? " · profissional" : ""}` : "Não definidas"} {...G("targets")}>
            <Notice>{p.goals?.source === "estimated" ? "Metas ESTIMADAS (Mifflin‑St Jeor + atividade). Com nutricionista, informe as metas dele(a) e marque “profissional”." : "Metas definidas por você ou por um profissional."}</Notice>
            <div className="grid grid-cols-2 gap-3"><Field label="Calorias (kcal)" htmlFor="k"><Input id="k" inputMode="numeric" {...t("kcal")} /></Field><Field label="Proteína (g)" htmlFor="pr"><Input id="pr" inputMode="numeric" {...t("prot")} /></Field><Field label="Carboidrato (g)" htmlFor="c"><Input id="c" inputMode="numeric" {...t("carbs")} /></Field><Field label="Gordura (g)" htmlFor="gf"><Input id="gf" inputMode="numeric" {...t("fat")} /></Field><Field label="Água (ml)" htmlFor="w"><Input id="w" inputMode="numeric" {...t("water")} /></Field><Field label="Origem" htmlFor="src"><Select id="src" {...t("source")}><option value="manual">Definidas por mim</option><option value="professional">Nutricionista/médico</option></Select></Field></div>
            <div className="grid grid-cols-2 gap-2"><Button onClick={saveGoals}>Salvar metas</Button><Button variant="secondary" onClick={recalc}>Recalcular</Button></div>
          </Group>
        </div>
      </section>

      <section>
        <SectionHead title="Preferências" />
        <div className="zv-card zv-list overflow-hidden">
          <div className="px-4 py-4">
            <div className="mb-3 flex items-center gap-3"><IconTile icon={Palette} size={36} /><div><p className="text-[14px] font-semibold">Aparência</p><p className="text-[12px] text-muted">O tema escuro é o padrão do ZENNVY.</p></div></div>
            <Segmented value={theme} onChange={applyTheme} options={[{ value: "dark", label: "Escuro" }, { value: "light", label: "Claro" }, { value: "system", label: "Sistema" }]} />
          </div>
          <Group icon={Pill} title="Medicamentos" summary={f.tirz ? `Tirzepatida${p.tirzepatideDose ? ` · ${p.tirzepatideDose}` : ""}` : p.otherMeds ? p.otherMeds : "Nenhum informado"} {...G("meds")}>
            <Notice kind="warn">O ZENNVY nunca sugere, altera ou interrompe medicamentos ou doses.</Notice>
            <Checkbox label="Utilizo tirzepatida (Mounjaro)" checked={f.tirz} onChange={(e) => set("tirz", e.target.checked)} />{f.tirz && <Field label="Dose informada pelo seu médico" htmlFor="d"><Input id="d" {...t("dose")} /></Field>}<Field label="Outros medicamentos" htmlFor="om"><Input id="om" {...t("other")} /></Field>
            <Button className="w-full" onClick={async () => { await db.profile.update(1, { usesTirzepatide: f.tirz, tirzepatideDose: f.dose, otherMeds: f.other }); ok("Medicamentos salvos."); }}>Salvar</Button>
          </Group>
        </div>
      </section>

      <section>
        <SectionHead title="Privacidade e dados" color="var(--zv-pink)" />
        <div className="zv-card zv-list overflow-hidden">
          <Group icon={ShieldCheck} title="Zennvy AI e privacidade" summary={p.consentAi ? "IA com acesso ao perfil" : "IA sem acesso ao perfil"} {...G("ai")}>
            <div className="zv-list"><Checkbox className="py-2.5" label="Permitir que a IA use meu perfil e registros" description="Enviado ao Google Gemini somente quando você usa a IA." checked={f.ai} onChange={(e) => set("ai", e.target.checked)} /><Checkbox className="py-2.5" label="Incluir medicamentos no contexto da IA" checked={f.med} onChange={(e) => set("med", e.target.checked)} /></div>
            <Field label="Chave da API Gemini (opcional)" htmlFor="key" hint="Se vazio, usa a chave embutida no app. Fica só neste aparelho."><Input id="key" type="password" autoComplete="off" {...t("key")} /></Field>
            <Button className="w-full" onClick={async () => { await db.profile.update(1, { consentAi: f.ai, consentMedication: f.med, geminiKey: f.key.trim() }); ok("Preferências salvas."); }}>Salvar</Button>
          </Group>
          <Group icon={Database} title="Backup" summary="Exportar ou importar seus dados" {...G("data")}>
            <p className="text-[13px] text-muted">Seus dados ficam só neste aparelho. O backup em JSON (sem a chave da IA) serve para trocar de celular.</p>
            <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={download}><Download className="size-4" strokeWidth={2} aria-hidden />Exportar</Button><label className={buttonClass("secondary", "md", "cursor-pointer")}><Upload className="size-4" strokeWidth={2} aria-hidden />Importar<input type="file" accept="application/json" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; if (!window.confirm("Importar substitui os dados atuais. Continuar?")) return; try { await importAll(await file.text()); ok("Backup importado."); } catch (x) { bad((x as Error).message); } }} /></label></div>
          </Group>
          <Group icon={Trash2} title="Apagar tudo" summary="Remove todos os dados deste aparelho" danger {...G("wipe")}>
            <Notice kind="warn">Remove permanentemente perfil, registros, atividades e conversas deste aparelho.</Notice><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder='Digite "APAGAR" para confirmar' aria-label="Confirmação" /><Button variant="danger" className="w-full" disabled={confirm !== "APAGAR"} onClick={wipeAll}>Apagar todos os dados</Button>
          </Group>
        </div>
      </section>

      <section>
        <SectionHead title="Sobre" />
        <div className="zv-card zv-list overflow-hidden">
          <Group icon={Info} title="ZENNVY 0.1" summary="Fontes de dados e avisos" {...G("about")}>
            <p className="text-[13px] leading-relaxed text-muted">Dados de produtos: <a className="underline" href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> (ODbL). Mapas: © OpenStreetMap contributors. Elevação: Copernicus DEM via Open‑Meteo. O ZENNVY fornece estimativas e não substitui profissionais de saúde.</p>
            <Credits />
          </Group>
        </div>
      </section>

      {msg && <div role="status" className="zv-rise fixed inset-x-0 bottom-[92px] z-50 mx-auto w-[min(440px,calc(100%-24px))]"><Notice kind={msg.ok ? "ok" : "error"} className="shadow-[0_18px_40px_-14px_rgb(0_0_0/.7)]">{msg.text}</Notice></div>}
    </div>
  );
}

/** Linha de grupo expansível: resumo quando fechado, formulário quando aberto. */
function Group({ icon, title, summary, open, onToggle, danger, children }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; title: string; summary: string; open: boolean; onToggle: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/50">
        <IconTile icon={icon} size={36} />
        <span className="min-w-0 flex-1"><span className={`block text-[14px] font-semibold ${danger ? "text-danger" : ""}`}>{title}</span><span className="block truncate text-[12px] text-muted">{summary}</span></span>
        <ChevronDown className={`size-[18px] shrink-0 text-faint transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="zv-rise space-y-4 px-4 pb-5 pt-1">{children}</div>}
    </div>
  );
}

function Credits() {
  const [c, setC] = useState<Record<string, Credit>>({});
  useEffect(() => { void loadCredits().then(setC); }, []);
  const items = Object.entries(c);
  if (!items.length) return null;
  return (
    <div><p className="mb-2 text-[12px] font-semibold text-muted">Créditos das imagens</p>
      <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-faint">{items.map(([k, v]) => <li key={k}>{v.title}{v.artist ? ` — ${v.artist}` : ""} · {v.license}{v.page && <> · <a className="underline" href={v.page} target="_blank" rel="noreferrer">fonte</a></>}</li>)}</ul>
    </div>
  );
}
