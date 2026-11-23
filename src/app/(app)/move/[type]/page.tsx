import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LiveTracker } from "@/components/move/LiveTracker";
import { getUserContext } from "@/lib/context";
import { getRecords } from "@/modules/activity/queries";
import { currentWeight, getMeasurements } from "@/modules/profile/queries";

export const metadata: Metadata = { title: "Atividade" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function TrackPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (UUID.test(type)) redirect(`/move/activity/${type}`);
  if (type !== "run" && type !== "walk") notFound();
  const { supabase, user, profile } = await getUserContext();
  const [records, measurements, consent] = await Promise.all([
    getRecords(supabase, user.id, type),
    getMeasurements(supabase, user.id, 20),
    supabase.from("consents").select("granted").eq("user_id", user.id).eq("kind", "location").maybeSingle(),
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/move" className="text-sm text-muted underline">← Zennvy Move</Link>
      <LiveTracker type={type} weightKg={currentWeight(measurements, profile)} locationConsent={Boolean(consent.data?.granted)} records={{ longestM: records.longestM, bestAvgPace: records.bestAvgPace }} />
    </div>
  );
}
