import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { SetupRequired } from "@/components/SetupRequired";
import { isSupabaseConfigured } from "@/lib/env";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SetupRequired />;
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-4 py-10">
      <ZennvyLogo size={44} />
      <div className="zv-rise rounded-card border border-line bg-surface p-6 sm:p-8">{children}</div>
    </main>
  );
}
