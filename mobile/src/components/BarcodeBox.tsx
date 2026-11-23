import { ScanBarcode } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";
import { lookupBarcode } from "../lib/search";

interface Det { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
export function BarcodeBox({ meal }: { meal?: string }) {
  const nav = useNavigate();
  const [code, setCode] = useState(""); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [scan, setScan] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  const supported = "BarcodeDetector" in window;
  async function go(v: string) { setBusy(true); setErr(null); const r = await lookupBarcode(v); setBusy(false); if (r.food) nav(`/food/${r.food.id}${meal ? `?meal=${meal}` : ""}`); else setErr(r.error ?? "Não encontrado."); }
  useEffect(() => {
    if (!scan) return; let stop = false; let stream: MediaStream | null = null;
    (async () => { try {
      const D = (window as unknown as { BarcodeDetector: new (o: object) => Det }).BarcodeDetector; const det = new D({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); vid.current!.srcObject = stream; await vid.current!.play();
      while (!stop) { const f = await det.detect(vid.current!).catch(() => []); if (f[0]?.rawValue) { setScan(false); setCode(f[0].rawValue); void go(f[0].rawValue); return; } await new Promise((r) => setTimeout(r, 250)); }
    } catch { setScan(false); setErr("Não foi possível usar a câmera. Digite o código."); } })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [scan]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-2">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void go(code); }}>
        <Input inputMode="numeric" placeholder="Código de barras (EAN/GTIN)" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Código de barras" />
        <Button type="submit" disabled={busy || !code.trim()}>{busy ? "…" : "Buscar"}</Button>
        {supported && <Button type="button" variant="secondary" onClick={() => setScan((s) => !s)} aria-label="Escanear"><ScanBarcode className="size-5" /></Button>}
      </form>
      {scan && <video ref={vid} playsInline muted className="aspect-video w-full rounded-xl bg-black object-cover" />}
      {err && <Notice kind="warn">{err}</Notice>}
    </div>
  );
}
