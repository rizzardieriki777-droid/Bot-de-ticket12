import { useState } from "react";
import { Button } from "../ds/Button";
import { Input } from "../ds/Form";
import { db, localDate } from "../db";

const QUICK = [150, 250, 330, 500, 750];
export function WaterQuick({ compact = false }: { compact?: boolean }) {
  const [custom, setCustom] = useState("");
  const add = (ml: number) => db.water.add({ date: localDate(), ts: Date.now(), ml });
  const list = compact ? QUICK.slice(0, 3) : QUICK;
  return (
    <div className="space-y-3">
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
        {list.map((ml) => <button key={ml} onClick={() => add(ml)} className="zv-press rounded-[14px] bg-surface-2 py-3 text-center hover:bg-surface-3"><span className="t-num block text-[15px]">+{ml}</span><span className="text-[10.5px] text-muted">ml</span></button>)}
      </div>
      {!compact && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = Math.round(Number(custom.replace(",", "."))); if (n > 0 && n <= 5000) { add(n); setCustom(""); } }}><Input inputMode="numeric" placeholder="Outra quantidade (ml)" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Quantidade em ml" /><Button type="submit" disabled={!custom}>Adicionar</Button></form>}
    </div>
  );
}
