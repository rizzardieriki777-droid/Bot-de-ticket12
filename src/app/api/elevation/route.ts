import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fetchDemElevations } from "@/modules/activity/dem";

const body = z.object({ points: z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)])).min(2).max(40_000) });

/** Prévia da elevação por modelo digital (DEM) para a tela de resumo. Exige login. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pontos inválidos." }, { status: 400 });
  const dem = await fetchDemElevations(parsed.data.points.map(([lat, lng]) => ({ lat, lng }))).catch(() => null);
  if (!dem) return NextResponse.json({ error: "Serviço de elevação indisponível." }, { status: 502 });
  return NextResponse.json({ elevation: dem.map((v) => (v == null ? null : Math.round(v * 10) / 10)), source: "Copernicus DEM 90 m (Open-Meteo)" });
}
