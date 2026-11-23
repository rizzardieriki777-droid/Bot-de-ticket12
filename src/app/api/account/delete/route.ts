import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Exclusão de conta (LGPD): apaga arquivos privados e o usuário; as FKs `on delete cascade` removem todo o resto. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { confirm?: string };
  if (body.confirm !== "EXCLUIR") return NextResponse.json({ error: "Confirmação ausente." }, { status: 400 });

  try {
    const admin = createAdminClient();
    for (const bucket of ["progress-photos", "meal-photos"]) {
      const { data: files } = await admin.storage.from(bucket).list(user.id, { limit: 1000 });
      if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${user.id}/${f.name}`));
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
  } catch {
    return NextResponse.json({ error: "Não foi possível excluir a conta agora. Tente novamente." }, { status: 500 });
  }
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
