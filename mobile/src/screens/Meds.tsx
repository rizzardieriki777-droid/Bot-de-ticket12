import { Pill } from "lucide-react";
import { useState } from "react";
import { Button } from "../ds/Button";
import { Card, PageHeader, SectionTitle } from "../ds/Card";
import { Checkbox, Field, Input } from "../ds/Form";
import { Notice } from "../ds/Notice";
import { db, type LocalProfile } from "../db";
import { useProfile } from "../lib/hooks";
import { IconTile } from "../ui";

export function Meds() {
  const p = useProfile();
  if (!p) return null;
  return <MedsForm key={p.createdAt} p={p} />;
}

function MedsForm({ p }: { p: LocalProfile }) {
  const [tirz, setTirz] = useState(p.usesTirzepatide); const [dose, setDose] = useState(p.tirzepatideDose); const [other, setOther] = useState(p.otherMeds);
  const [ctx, setCtx] = useState(p.consentMedication); const [saved, setSaved] = useState(false);
  const has = p.usesTirzepatide || p.otherMeds.trim();
  return (
    <div className="zv-stagger space-y-4">
      <PageHeader back={{ to: "/plano", label: "Nutrição" }} eyebrow="Cuidados" title="Medicamentos" subtitle="Registro informado por você, para contextualizar a IA." />
      <Notice kind="warn" title="Importante">O ZENNVY nunca sugere, altera ou interrompe medicamentos ou doses. A dose abaixo é apenas o que o seu médico informou. Em caso de dúvida, fale com o profissional que acompanha você.</Notice>
      <Card>
        <SectionTitle eyebrow="Registro">Em uso</SectionTitle>
        {!has ? <p className="text-[15px] text-muted">Nenhum medicamento informado.</p> : (
          <ul className="space-y-3">
            {p.usesTirzepatide && <li className="flex items-center gap-3"><IconTile icon={Pill} tone="lav" /><div><p className="font-semibold">Tirzepatida (Mounjaro)</p><p className="text-sm text-muted">{p.tirzepatideDose ? `Dose informada: ${p.tirzepatideDose}` : "Dose não informada"}</p></div></li>}
            {p.otherMeds.trim() && <li className="flex items-center gap-3"><IconTile icon={Pill} /><div><p className="font-semibold">Outros</p><p className="text-sm text-muted">{p.otherMeds}</p></div></li>}
          </ul>)}
      </Card>
      <Card className="space-y-4">
        <SectionTitle>Atualizar</SectionTitle>
        <Checkbox label="Utilizo tirzepatida (Mounjaro)" checked={tirz} onChange={(e) => setTirz(e.target.checked)} />
        {tirz && <Field label="Dose informada pelo seu médico" htmlFor="dose" hint="Apenas registro. Ex.: 5 mg por semana."><Input id="dose" value={dose} onChange={(e) => setDose(e.target.value)} maxLength={80} /></Field>}
        <Field label="Outros medicamentos" htmlFor="other"><Input id="other" value={other} onChange={(e) => setOther(e.target.value)} maxLength={300} /></Field>
        <Checkbox label="Incluir no contexto da Zennvy AI" description="A IA poderá considerar apetite, hidratação e alimentação. Nunca prescreve." checked={ctx} onChange={(e) => setCtx(e.target.checked)} />
        <Button className="w-full" onClick={async () => { await db.profile.update(1, { usesTirzepatide: tirz, tirzepatideDose: tirz ? dose : "", otherMeds: other, consentMedication: ctx }); setSaved(true); }}>Salvar</Button>
        {saved && <Notice kind="ok">Salvo.</Notice>}
      </Card>
    </div>
  );
}
