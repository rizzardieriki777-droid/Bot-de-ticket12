import type { Metadata } from "next";
import Link from "next/link";
import { CustomFoodForm } from "@/components/food/CustomFoodForm";
import { Card, PageHeader } from "@/components/ui/Card";

export const metadata: Metadata = { title: "Cadastrar produto" };

export default function NewFood() {
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/food" className="text-sm text-muted underline">← Zennvy Food</Link>
      <PageHeader title="Cadastrar produto" subtitle="Informe os dados exatamente como estão na embalagem." />
      <Card><CustomFoodForm /></Card>
    </div>
  );
}
