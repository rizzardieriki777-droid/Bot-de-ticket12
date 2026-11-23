import type { Metadata } from "next";
import Link from "next/link";
import { TreadmillForm } from "@/components/move/TreadmillForm";
import { Card, PageHeader } from "@/components/ui/Card";
import { getUserContext } from "@/lib/context";
import { currentWeight, getMeasurements } from "@/modules/profile/queries";

export const metadata: Metadata = { title: "Esteira" };

export default async function TreadmillPage() {
  const { supabase, user, profile, today } = await getUserContext();
  const weight = currentWeight(await getMeasurements(supabase, user.id, 20), profile);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/move" className="text-sm text-muted underline">← Zennvy Move</Link>
      <PageHeader title="Esteira" subtitle="Registre o treino sem GPS." />
      <Card><TreadmillForm today={today} weightKg={weight} /></Card>
    </div>
  );
}
