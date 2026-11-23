"use client";

import { useState, useTransition } from "react";
import { addWater } from "@/modules/hydration/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";

const QUICK = [150, 250, 330, 500, 750];

export function WaterQuickAdd({ compact = false }: { compact?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [custom, setCustom] = useState("");

  function add(ml: number) {
    setError(null);
    start(async () => { const r = await addWater(ml); if (r.error) setError(r.error); });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(compact ? QUICK.slice(0, 3) : QUICK).map((ml) => (
          <Button key={ml} type="button" variant="secondary" size="sm" disabled={pending} onClick={() => add(ml)}>+{ml} ml</Button>
        ))}
      </div>
      {!compact && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = Number(custom.replace(",", ".")); if (n > 0) { add(Math.round(n)); setCustom(""); } }}>
          <Input inputMode="numeric" placeholder="Outra quantidade (ml)" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Quantidade em ml" />
          <Button type="submit" disabled={pending || !custom}>Adicionar</Button>
        </form>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
