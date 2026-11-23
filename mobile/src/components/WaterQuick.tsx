import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { db, localDate } from "../db";

const QUICK = [150, 250, 330, 500, 750];
export function WaterQuick({ compact = false }: { compact?: boolean }) {
  const [custom, setCustom] = useState("");
  const add = (ml: number) => db.water.add({ date: localDate(), ts: Date.now(), ml });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">{(compact ? QUICK.slice(0, 3) : QUICK).map((ml) => <Button key={ml} variant="secondary" size="sm" onClick={() => add(ml)}>+{ml} ml</Button>)}</div>
      {!compact && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = Math.round(Number(custom.replace(",", "."))); if (n > 0 && n <= 5000) { add(n); setCustom(""); } }}><Input inputMode="numeric" placeholder="Outra quantidade (ml)" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Quantidade em ml" /><Button type="submit" disabled={!custom}>Adicionar</Button></form>}
    </div>
  );
}
