import { redirect } from "next/navigation";
import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { SetupRequired } from "@/components/SetupRequired";
import { BottomNav, SidebarNav } from "@/components/shell/AppNav";
import { Button } from "@/components/ui/Button";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/modules/auth/actions";
import { getProfile } from "@/modules/profile/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SetupRequired />;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const profile = await getProfile(supabase, user.id);
  if (!profile?.onboarded_at) redirect("/onboarding");

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between border-r border-line p-5 lg:flex">
        <div className="space-y-8">
          <ZennvyLogo />
          <SidebarNav />
        </div>
        <form action={signOut}>
          <p className="mb-2 truncate px-1 text-xs text-muted">{profile.display_name}</p>
          <Button variant="secondary" size="sm" className="w-full">Sair</Button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-8 lg:pb-12 lg:pt-10">
        <div className="mb-6 flex items-center justify-between lg:hidden"><ZennvyLogo size={32} /></div>
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
