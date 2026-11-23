import { Clock, Flame } from "lucide-react";
import Link from "next/link";
import { ZennvyMark } from "@/components/brand/ZennvyMark";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, type Recipe } from "@/modules/recipes/types";

export function RecipeCard({ r, favorite }: { r: Recipe; favorite?: boolean }) {
  return (
    <Link href={`/recipes/${r.slug}`} className="group overflow-hidden rounded-card border border-line bg-surface transition hover:border-fg/30">
      <div className="relative grid aspect-[16/10] place-items-center bg-surface-2">
        {r.image_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={r.image_url} alt={r.title} loading="lazy" className="size-full object-cover transition group-hover:scale-[1.03]" />
          : <ZennvyMark className="w-14 text-muted/30" title="" aria-hidden />}
        <span className="absolute left-3 top-3 rounded-full bg-ink/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">{CATEGORY_LABEL[r.category]}</span>
        {favorite && <span className="absolute right-3 top-3 rounded-full bg-brand px-2 py-1 text-[10px] font-black text-ink">★</span>}
      </div>
      <div className="space-y-2 p-4">
        <h3 className="line-clamp-2 font-bold leading-snug">{r.title}</h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1"><Flame className="size-3.5" aria-hidden />{Math.round(Number(r.kcal_serving))} kcal</span>
          <span>P {Number(r.protein_g).toLocaleString("pt-BR")} g</span>
          {r.prep_minutes != null && <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{r.prep_minutes} min</span>}
          {r.difficulty && <span>{DIFFICULTY_LABEL[r.difficulty]}</span>}
        </div>
      </div>
    </Link>
  );
}
