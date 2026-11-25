import { useLiveQuery } from "dexie-react-hooks";
import { Bell, BookOpen, Camera, ChevronRight, Droplet, MessageCircle, Pill, Plus, ScanBarcode, ScanLine, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, Eyebrow, PageHeader, SectionHead, TextLink } from "../ds/Card";
import { BladeMeter, ProgressBar } from "../ds/Progress";
import { db, loadRecipes, localDate } from "../db";
import { consumed } from "../lib/data";
import { useEntries, useProfile, useWaterTotal } from "../lib/hooks";
import { useReminders } from "../lib/reminders";
import { Sheet } from "../components/Sheet";
import { IconTile, ProductImg, RoundBtn } from "../ui";

/** Central de Nutrição: diário, receitas, alimentos, Zennvy AI, hidratação e medicamentos. */
export function Plano() {
  const profile = useProfile();
  const reminders = useReminders();
  const today = localDate();
  const entries = useEntries(today) ?? [];
  const water = useWaterTotal(today) ?? 0;
  const [bell, setBell] = useState(false);
  const [nRecipes, setNRecipes] = useState(0);
  const foodCount = useLiveQuery(() => db.foods.count(), []) ?? 0;
  const sample = useLiveQuery(() => db.foods.filter((f) => !!f.image_url).first(), []);
  useEffect(() => { void loadRecipes().then((r) => setNRecipes(r.length)); }, []);
  if (!profile) return null;
  const eaten = consumed(entries); const goals = profile.goals;
  const meals = new Set(entries.map((e) => e.meal)).size;

  return (
    <div className="zv-stagger space-y-5">
      <PageHeader eyebrow="Nutrição" title="Alimentação" subtitle={profile.goalWeightKg != null ? `Meta de peso: ${profile.goalWeightKg.toLocaleString("pt-BR")} kg` : "Diário, receitas, alimentos e IA em um só lugar."}
        action={<RoundBtn label={`Notificações${reminders.length ? ` (${reminders.length})` : ""}`} onClick={() => setBell(true)}><Bell className="size-[18px]" strokeWidth={1.75} aria-hidden />{reminders.length > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-lime ring-2 ring-[var(--zv-surface)]" aria-hidden />}</RoundBtn>} />

      {/* ── diário de hoje ── */}
      <Card tone="pink">
        <div className="flex items-center justify-between"><Eyebrow color="var(--d-food)">Diário de hoje</Eyebrow><TextLink to="/diary">Abrir</TextLink></div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="t-num text-[40px]">{Math.round(eaten.kcal).toLocaleString("pt-BR")}<span className="t-unit ml-1 text-[13px]">{goals ? `/ ${goals.kcal.toLocaleString("pt-BR")} kcal` : "kcal"}</span></p>
          <p className="pb-1 text-[12px] text-muted"><b className="tnum text-fg">{meals}</b> de 6 refeições</p>
        </div>
        {goals && <ProgressBar value={eaten.kcal} max={goals.kcal} thick accent="var(--d-food)" className="mt-3" label="Calorias de hoje" />}
        <div className="mt-3 flex gap-4 text-[12px] text-muted"><span>P <b className="tnum text-fg">{Math.round(eaten.protein)} g</b></span><span>C <b className="tnum text-fg">{Math.round(eaten.carbs)} g</b></span><span>G <b className="tnum text-fg">{Math.round(eaten.fat)} g</b></span></div>
        <Link to="/diary/add" className="zv-press mt-4 flex h-12 items-center justify-center gap-2 rounded-[14px] bg-lime text-[15px] font-semibold text-ink"><Plus className="size-[18px]" strokeWidth={2.2} aria-hidden />Registrar refeição</Link>
      </Card>

      {/* ── catálogo ── */}
      <section>
        <SectionHead title="Explorar" color="var(--zv-pink)" />
        <div className="grid grid-cols-2 gap-3">
          <Link to="/recipes" className="zv-card zv-press flex flex-col overflow-hidden p-0">
            <div className="relative h-[104px] overflow-hidden bg-surface-2 p-4">
              <p className="t-num text-[44px] text-food">{nRecipes}</p>
              <p className="mt-1 text-[11px] font-medium text-muted">receitas fit</p>
            </div>
            <div className="p-4 pt-3"><p className="flex items-center gap-2 text-[15px] font-semibold"><BookOpen className="size-4 text-food" strokeWidth={2} aria-hidden />Receitas</p><p className="mt-1 text-[12px] text-muted">Doces, salgadas e bebidas</p></div>
          </Link>
          <Link to="/food" className="zv-card zv-press flex flex-col overflow-hidden p-0">
            <div className="relative grid h-[104px] place-items-center bg-surface-2">
              <div className="h-[78px] w-[78px] overflow-hidden rounded-[14px] bg-white p-1.5 shadow-lg"><ProductImg src={sample?.image_url} className="size-full object-contain" /></div>
              <ScanLine className="absolute right-3 top-3 size-5 text-faint" strokeWidth={1.75} aria-hidden />
            </div>
            <div className="p-4 pt-3"><p className="flex items-center gap-2 text-[15px] font-semibold"><ScanBarcode className="size-4 text-energy" strokeWidth={2} aria-hidden />Alimentos</p><p className="mt-1 text-[12px] text-muted">{foodCount.toLocaleString("pt-BR")} rótulos · escaneie e calcule</p></div>
          </Link>
        </div>
      </section>

      {/* ── Zennvy AI ── */}
      <Link to="/ai" className="zv-card zv-hero-lav zv-press block p-5">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-lav text-ink"><Sparkles className="size-6" strokeWidth={1.75} aria-hidden /></span>
          <div className="min-w-0 flex-1"><p className="t-title text-[18px]">Zennvy AI</p><p className="mt-1 text-[13px] leading-snug text-muted">Pergunte sobre seu dia, leia rótulos e estime refeições por foto.</p></div>
          <ChevronRight className="mt-1 size-5 shrink-0 text-faint" aria-hidden />
        </div>
        <div className="mt-4 flex gap-2">{([[MessageCircle, "Conversa"], [ScanBarcode, "Rótulo"], [Camera, "Refeição"]] as const).map(([I, l]) => <span key={l} className="inline-flex items-center gap-1.5 rounded-[10px] border border-line-strong px-2.5 py-1.5 text-[12px] font-medium text-muted"><I className="size-3.5" strokeWidth={1.9} aria-hidden />{l}</span>)}</div>
      </Link>

      {/* ── cuidados ── */}
      <section>
        <SectionHead title="Cuidados" color="var(--d-water)" />
        <div className="zv-card zv-list overflow-hidden">
          <Link to="/water" className="block px-4 py-3.5">
            <div className="flex items-center gap-3"><IconTile icon={Droplet} size={36} /><div className="min-w-0 flex-1"><p className="text-[14px] font-semibold">Hidratação</p><p className="text-[12px] text-muted"><span className="tnum">{(water / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</span> de <span className="tnum">{(profile.waterGoalMl / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</span> L hoje</p></div><ChevronRight className="size-[18px] text-faint" aria-hidden /></div>
            <BladeMeter value={water} max={profile.waterGoalMl} n={10} className="mt-3 h-2" label="Água de hoje" />
          </Link>
          <Link to="/meds" className="flex items-center gap-3 px-4 py-3.5"><IconTile icon={Pill} size={36} /><div className="min-w-0 flex-1"><p className="text-[14px] font-semibold">Medicamentos</p><p className="truncate text-[12px] text-muted">{profile.usesTirzepatide ? `Tirzepatida${profile.tirzepatideDose ? ` · ${profile.tirzepatideDose}` : ""}` : profile.otherMeds || "Registro informado por você"}</p></div><ChevronRight className="size-[18px] text-faint" aria-hidden /></Link>
        </div>
      </section>

      <Sheet open={bell} onClose={() => setBell(false)} title="Notificações">
        {reminders.length === 0 ? <p className="text-[14px] text-muted">Tudo em dia. Quando houver algo pendente (água, refeições, peso), aparece aqui.</p> : <ul className="space-y-2">{reminders.map((r) => <li key={r.id}><Link to={r.to} onClick={() => setBell(false)} className="zv-press flex items-center gap-3 rounded-[14px] bg-surface-2 px-4 py-3 text-[14px]"><span className="zv-blade h-3 w-1.5 shrink-0 bg-lime" aria-hidden /><span className="flex-1">{r.text}</span><ChevronRight className="size-4 text-faint" aria-hidden /></Link></li>)}</ul>}
      </Sheet>
    </div>
  );
}
