import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecipeView } from "@/components/recipes/RecipeView";
import { PageHeader } from "@/components/ui/Card";
import { getUserContext } from "@/lib/context";
import { getFavoriteIds, getRecipeBySlug } from "@/modules/recipes/queries";
import { CATEGORY_LABEL, DIFFICULTY_LABEL } from "@/modules/recipes/types";

export const metadata: Metadata = { title: "Receita" };

export default async function RecipePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, user, today } = await getUserContext();
  const recipe = await getRecipeBySlug(supabase, slug);
  if (!recipe) notFound();
  const favs = await getFavoriteIds(supabase, user.id);
  return (
    <div className="space-y-6">
      <Link href="/recipes" className="text-sm text-muted underline">← Zennvy Recipes</Link>
      <PageHeader title={recipe.title} subtitle={[CATEGORY_LABEL[recipe.category], recipe.subcategory, recipe.prep_minutes != null && `${recipe.prep_minutes} min`, recipe.difficulty && DIFFICULTY_LABEL[recipe.difficulty]].filter(Boolean).join(" · ")} />
      {recipe.description && <p className="-mt-3 max-w-2xl text-muted">{recipe.description}</p>}
      <RecipeView recipe={recipe} favorite={favs.includes(recipe.id)} today={today} />
    </div>
  );
}
