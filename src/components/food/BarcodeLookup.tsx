"use client";

import { ScanBarcode } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { lookupBarcode } from "@/modules/foods/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { Notice } from "@/components/ui/Notice";

interface BarcodeDetectorLike { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike;

/** Busca por código de barras: digitação ou câmera (via BarcodeDetector quando o navegador suporta). */
export function BarcodeLookup() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const supported = typeof window !== "undefined" && "BarcodeDetector" in window;

  function go(value: string) {
    setError(null);
    start(async () => {
      const r = await lookupBarcode(value);
      if (r.id) router.push(`/food/${r.id}`);
      else setError(r.error ?? "Não encontrado.");
    });
  }

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        const Detector = (window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector;
        const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "itf"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        while (!stop) {
          const found = await detector.detect(v).catch(() => []);
          if (found[0]?.rawValue) { setScanning(false); setCode(found[0].rawValue); go(found[0].rawValue); return; }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch {
        setScanning(false);
        setError("Não foi possível acessar a câmera. Digite o código manualmente.");
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  return (
    <div className="space-y-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) go(code); }}>
        <Input inputMode="numeric" placeholder="Código de barras (EAN/GTIN)" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Código de barras" />
        <Button type="submit" disabled={pending || !code.trim()}>{pending ? "Buscando…" : "Buscar"}</Button>
        {supported && <Button type="button" variant="secondary" onClick={() => setScanning((s) => !s)} aria-label="Escanear com a câmera"><ScanBarcode className="size-5" /></Button>}
      </form>
      {scanning && <video ref={videoRef} playsInline muted className="aspect-video w-full rounded-xl bg-black object-cover" />}
      {error && <Notice kind="warn">{error}</Notice>}
    </div>
  );
}
