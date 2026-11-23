"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { POLICY_VERSION } from "./consent";

const kinds = z.enum(["health_data", "ai_processing", "location", "progress_photos", "medication_context"]);

/** Concede um consentimento específico (ex.: localização, no momento do primeiro uso). */
export async function grantConsent(kind: string): Promise<{ ok?: boolean; error?: string }> {
  const k = kinds.safeParse(kind);
  if (!k.success) return { error: "Consentimento inválido." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sessão expirada." };
  const { error } = await supabase.from("consents").upsert({ user_id: user.id, kind: k.data, granted: true, policy_version: POLICY_VERSION, updated_at: new Date().toISOString() });
  return error ? { error: "Não foi possível salvar." } : { ok: true };
}
