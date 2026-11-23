import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { SetupRequired } from "@/components/SetupRequired";
import { OnboardingForm } from "@/components/onboarding/OnboardingForm";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/modules/profile/queries";

export const metadata: Metadata = { title: "Seu perfil" };

export default async function OnboardingPage() {
  if (!isSupabaseConfigured()) return <SetupRequired />;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const profile = await getProfile(supabase, user.id);
  if (profile?.onboarded_at) redirect("/dashboard");
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-8">
      <ZennvyLogo className="mb-8" />
      <div className="rounded-card border border-line bg-surface p-5 sm:p-7">
        <OnboardingForm defaultName={profile?.display_name ?? ""} />
      </div>
    </main>
  );
}
