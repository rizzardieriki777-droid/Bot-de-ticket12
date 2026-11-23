import Image from "next/image";
import Link from "next/link";
import { CONFIDENCE_LABEL, type Food } from "@/modules/foods/types";

export function FoodCard({ food }: { food: Food }) {
  const u = food.per_unit;
  return (
    <Link href={`/food/${food.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:border-fg/30">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
        {food.image_url && /^https:\/\/(images|static)\.openfoodfacts\.org\//.test(food.image_url)
          ? <Image src={food.image_url} alt="" fill sizes="64px" className="object-contain" />
          : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{food.name}</p>
        <p className="truncate text-xs text-muted">{[food.brand, food.category].filter(Boolean).join(" · ") || "—"}</p>
        <p className="mt-0.5 text-[11px] text-muted">{CONFIDENCE_LABEL[food.confidence]}</p>
      </div>
      <div className="text-right">
        <p className="tnum text-lg font-black">{food.kcal_100g != null ? Math.round(Number(food.kcal_100g)) : "—"}</p>
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">kcal/100{u}</p>
      </div>
    </Link>
  );
}
