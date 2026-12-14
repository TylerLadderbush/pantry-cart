import { notFound, redirect } from "next/navigation";
import { verifySession } from "@/lib/auth/session";
import { getRecipeDetail } from "@/lib/recipe-detail";
import { getRatingSummary } from "@/lib/ratings";
import { getComments } from "@/lib/comments";
import AppHeader from "@/app/_components/app-header";
import RecipeView, { type RecipeViewData } from "@/app/_components/recipe-view";
import RatingAndComments from "@/app/recipes/[recipeId]/rating-and-comments";

function sourceLabel(
  source: "spoonacular" | "user" | "ai",
  authorDisplayName: string | null
): string {
  if (source === "spoonacular") return "From Spoonacular";
  if (source === "ai") return "Created by PantryCart AI";
  return `By ${authorDisplayName ?? "Unknown"}`;
}

export default async function RecipePage({
  params,
}: {
  params: Promise<{ recipeId: string }>;
}) {
  const session = await verifySession();
  if (!session) {
    redirect("/login");
  }

  const { recipeId } = await params;
  const recipe = await getRecipeDetail(recipeId);

  if (!recipe) {
    notFound();
  }

  const [ratingSummary, comments] = await Promise.all([
    getRatingSummary(recipeId, session.userId, recipe.spoonacularScore),
    getComments(recipeId),
  ]);

  const viewData: RecipeViewData = {
    title: recipe.title,
    imageUrl: recipe.imageUrl,
    sourceLabel: sourceLabel(recipe.source, recipe.authorDisplayName),
    // Spoonacular's description/instructions are author-formatted HTML from
    // a trusted third-party API - safe to render directly. User-submitted
    // and AI-generated text must never go through the dangerouslySetInnerHTML
    // path, since both can hold arbitrary/untrusted content.
    isTrustedHtml: recipe.source === "spoonacular",
    isAiGenerated: recipe.source === "ai",
    summary: recipe.summary,
    instructions: recipe.instructions,
    analyzedInstructions: recipe.analyzedInstructions,
    servings: recipe.servings,
    readyInMinutes: recipe.readyInMinutes,
    preparationMinutes: recipe.preparationMinutes,
    cookingMinutes: recipe.cookingMinutes,
    calories: recipe.calories,
    proteinGrams: recipe.proteinGrams,
    fatGrams: recipe.fatGrams,
    carbsGrams: recipe.carbsGrams,
    ingredients: recipe.ingredients,
  };

  return (
    <main className="min-h-screen bg-green-100 text-gray-900">
      <AppHeader />

      <article className="mx-auto max-w-7xl px-8 py-10">
        <RecipeView recipe={viewData} />

        <RatingAndComments
          recipeId={recipe.recipeId}
          currentUserId={session.userId}
          initialRating={ratingSummary}
          initialComments={comments}
        />
      </article>
    </main>
  );
}
