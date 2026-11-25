import { useLiveQuery } from "dexie-react-hooks";
import { Bell, CalendarDays, ChartNoAxesColumn, ChefHat, Droplet, Pill, ScanBarcode, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/Card";
import { addDays } from "@/lib/dates";
import { db, loadRecipes, localDate } from "../db";
import { useProfile } from "../lib/hooks";
import { Sheet } from "../components/Sheet";
import { Photo, ProductImg, RoundBtn, RobotMascot, RunnerArt } from "../ui";

/** Lembretes derivados dos dados reais do usuário (nada fictício). */
function useReminders() {
  const profile = useProfile(); const today = localDate();
  return useLiveQuery(async () => {
    if (!profile) return [] as { id: string; text: string; to: string }[];
    const out: { id: string; text: string; to: string }[] = [];
    const hour = new Date().getHours();
    const water = (await db.water.where("date").equals(today).toArray()).reduce((a, w) => a + w.ml, 0);
    if (water < profile.waterGoalMl) out.push({ id: "water", text: `Faltam ${(profile.waterGoalMl - water).toLocaleString("pt-BR")} ml para a meta de água de hoje.`, to: "/water" });
    if (hour >= 11 && (await db.entries.where("date").equals(today).count()) === 0) out.push({ id: "food", text: "Você ainda não registrou nenhuma refeição hoje.", to: "/diary/add" });
    const lastW = (await db.measurements.orderBy("date").toArray()).filter((m) => m.weightKg != null).at(-1);
    if (!lastW || lastW.date <= addDays(today, -7)) out.push({ id: "weight", text: lastW ? `Seu último peso foi registrado em ${new Date(`${lastW.date}T12:00:00`).toLocaleDateString("pt-BR")}.` : "Registre seu peso para acompanhar a evolução.", to: "/body" });
    return out;
  }, [profile?.waterGoalMl, today]) ?? [];
}

export function Plano() {
  const profile = useProfile();
  const reminders = useReminders();
  const [bell, setBell] = useState(false);
  const [nRecipes, setNRecipes] = useState(0);
  const foodCount = useLiveQuery(() => db.foods.count(), []) ?? 0;
  const sample = useLiveQuery(() => db.foods.filter((f) => !!f.image_url).first(), []);
  useEffect(() => { void loadRecipes().then((r) => setNRecipes(r.length)); }, []);
  if (!profile) return null;
  const small = [{ to: "/body", l: "Evolução\nCorporal", I: ChartNoAxesColumn, c: "card-pink" }, { to: "/water", l: "Hidratação", I: Droplet, c: "card-lav" }, { to: "/meds", l: "Medicamentos\nEx.: Tirzepatida", I: Pill, c: "card-pink" }] as const;
  return (
    <div className="zv-stagger space-y-4">
      <header className="flex items-center gap-3">
        <Link to="/settings" aria-label="Abrir perfil" className="grid size-12 shrink-0 place-items-center rounded-full bg-lime text-lg font-bold text-ink">{profile.name.trim().charAt(0).toUpperCase()}</Link>
        <div className="flex-1"><h1 className="text-xl font-semibold leading-tight">Seu plano</h1><p className="text-[15px] text-muted">{profile.goalWeightKg != null ? `Meta: ${profile.goalWeightKg.toLocaleString("pt-BR")} kg` : "Defina sua meta de peso em Perfil"}</p></div>
        <RoundBtn label={`Notificações${reminders.length ? ` (${reminders.length})` : ""}`} onClick={() => setBell(true)}><Bell className="size-5" fill="currentColor" aria-hidden />{reminders.length > 0 && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-hot ring-2 ring-surface-2" aria-hidden />}</RoundBtn>
      </header>

      <Link to="/move" className="card-lime card-lift relative block min-h-[190px] overflow-hidden rounded-[24px] p-5">
        <RunnerArt className="size-11" />
        <h2 className="mt-3 text-[26px] font-bold leading-none">Zennvy Move</h2>
        <div className="max-w-[62%]"><p className="mt-3 text-[15px] font-medium">Corrida • Caminhada • Esteira</p><p className="text-[15px]">GPS, ritmo, elevação e kcal</p></div>
        <RunnerArt className="pointer-events-none absolute -bottom-5 -right-1 h-[140px] w-[140px] text-black/85" />
      </Link>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link to="/recipes" className="card-pink card-lift relative min-h-[196px] overflow-hidden rounded-[24px] p-4">
          <span className="flex items-center gap-2 text-xl font-semibold"><ChefHat className="size-8" strokeWidth={1.6} aria-hidden />Receitas</span>
          <p className="mt-3 text-[17px] font-medium">{nRecipes} receitas fit</p><p className="mt-2 max-w-[60%] text-[13px] leading-snug text-black/70">Doces, Salgadas e Bebidas</p>
          <Photo name={["r-pasta-cremosa-de-atum", "r-mingau-de-aveia-com-chocolate"]} className="absolute -bottom-3 -right-4 h-24 w-[62%] rotate-[-6deg] rounded-2xl shadow-lg" />
        </Link>
        <Link to="/food" className="card-lav card-lift relative min-h-[196px] overflow-hidden rounded-[24px] p-4">
          <span className="flex items-center gap-2 text-xl font-semibold"><ScanBarcode className="size-8" strokeWidth={1.6} aria-hidden />Alimentos</span>
          <p className="mt-3 text-[17px] font-medium">{foodCount.toLocaleString("pt-BR")} rótulos</p><p className="mt-2 max-w-[62%] text-[13px] leading-snug text-black/70">Consulte, escaneie e calcule porções</p>
          <div className="absolute -bottom-2 -right-2 h-[84px] w-[48%] rotate-[8deg] overflow-hidden rounded-2xl bg-white shadow-lg"><ProductImg src={sample?.image_url} className="size-full object-contain p-1.5" /></div>
        </Link>
        <Link to="/ai" className="card-pink card-lift relative min-h-[170px] overflow-hidden rounded-[24px] p-4">
          <span className="flex items-center gap-2 text-xl font-semibold"><Sparkles className="size-7" fill="currentColor" aria-hidden />Zennvy AI</span>
          <p className="mt-3 max-w-[58%] text-[15px] leading-snug">Sua assistente inteligente</p>
          <RobotMascot className="absolute -bottom-1 right-1 h-[96px]" />
        </Link>
        <Link to="/diary" className="card-pink card-lift relative min-h-[170px] overflow-hidden rounded-[24px] p-4">
          <span className="flex items-center gap-2 text-lg font-semibold"><CalendarDays className="size-7" strokeWidth={1.6} aria-hidden />Diário alimentar</span>
          <p className="mt-3 max-w-[62%] text-[14px] leading-snug">Registre suas refeições e macros</p>
          <Photo name={["r-panqueca-de-aveia-e-ovo-com-pasta-de-amendoim", "r-omelete-cremosa-de-requeijao"]} className="absolute -bottom-3 -right-4 h-24 w-[62%] rotate-[6deg] rounded-2xl shadow-lg" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {small.map(({ to, l, I, c }) => (<Link key={to} to={to} className={`${c} card-lift flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-[22px] p-3 text-center text-[13px] font-semibold leading-tight`}><I className="size-7" strokeWidth={1.7} aria-hidden /><span className="whitespace-pre-line">{l}</span></Link>))}
      </div>

      <Sheet open={bell} onClose={() => setBell(false)} title="Notificações">
        {reminders.length === 0 ? <p className="text-muted">Tudo em dia. Quando houver algo pendente (água, refeições, peso), aparece aqui.</p> : <ul className="space-y-2">{reminders.map((r) => <li key={r.id}><Link to={r.to} onClick={() => setBell(false)} className="block rounded-2xl bg-surface-2 px-4 py-3 text-[15px]">{r.text}</Link></li>)}</ul>}
      </Sheet>
      <Card className="hidden" />
    </div>
  );
}
