import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const TABLES = ["profiles", "consents", "medications", "body_measurements", "progress_photos", "food_entries", "favorite_meals", "water_logs", "activities", "ai_messages", "recipe_favorites"] as const;

/** Portabilidade (LGPD, art. 18): todos os dados do usuário em JSON. RLS garante que só retorna os próprios. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), user_id: user.id, email: user.email };
  for (const t of TABLES) {
    const { data } = await supabase.from(t).select("*").limit(50_000);
    out[t] = data ?? [];
  }
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="zennvy-dados-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" },
  });
}
