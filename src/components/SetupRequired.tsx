import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { Notice } from "@/components/ui/Notice";

export function SetupRequired() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 px-4">
      <ZennvyLogo />
      <Notice kind="warn" title="Configuração pendente">
        Defina <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> em <code>.env.local</code>,
        aplique as migrações de <code>supabase/migrations</code> e reinicie o servidor. Veja o README para o passo a passo.
      </Notice>
    </main>
  );
}
