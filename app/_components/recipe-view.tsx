import InstructionsChecklist from "@/app/_components/instructions-checklist";
import { isPantryStaple } from "@/lib/pantry-staples";

type AnalyzedInstructionStep = {
  number: number;
  step: string;
};

type AnalyzedInstructionSet = {
  name: string;
  steps: AnalyzedInstructionStep[];
};

export type RecipeViewIngredient = {
  ingredientId: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  originalText: string | null;
  // Only ever non-null for an AI-generated recipe - see RecipeIngredient in
  // lib/recipe-detail.ts.
  onHand: boolean | null;
};

// Deliberately narrower than any one data source's shape (RecipeDetail,
// the AI generator's preview, etc.) - just what's actually rendered here.
// Both /recipes/[recipeId] (a real, saved recipe) and the AI generator's
// unsaved preview map their own data into this same shape, so they render
// through this exact same component rather than two similar-looking copies.
export type RecipeViewData = {
  title: string;
  imageUrl: string | null;
  // Pre-resolved display text ("From Spoonacular" / "By {username}" /
  // "Created by PantryCart AI") - which label applies depends on the
  // recipe's source, which only the caller knows.
  sourceLabel: string;
  // Whether summary/instructions are trusted, author-formatted HTML (true
  // only for Spoonacular) vs. plain text that must never be interpreted as
  // HTML (user-submitted or AI-generated).
  isTrustedHtml: boolean;
  // Shows a disclaimer under the nutrition facts - an AI-generated
  // recipe's calories/macros are the model's own estimate, not a verified
  // figure the way a user-submitted or Spoonacular recipe's values are.
  isAiGenerated: boolean;
  summary: string | null;
  instructions: string | null;
  analyzedInstructions: AnalyzedInstructionSet[] | null;
  servings: number | null;
  readyInMinutes: number | null;
  preparationMinutes: number | null;
  cookingMinutes: number | null;
  calories: number | null;
  proteinGrams: number | null;
  fatGrams: number | null;
  carbsGrams: number | null;
  ingredients: RecipeViewIngredient[];
};

function formatNumber(value: number | null, suffix = ""): string {
  if (value === null) return "—";
  return `${value}${suffix}`;
}

function formatGrams(value: number | null): string {
  if (value === null) return "—";
  return `${Math.round(value)}g`;
}

export default function RecipeView({
  recipe,
  shoppingListFirst = false,
}: {
  recipe: RecipeViewData;
  // The dedicated shopping-list page's whole point is the list of what to
  // buy, not the dish itself - set this to move that section up top (ahead
  // of the description/full ingredient list) instead of its normal spot
  // just before the instructions.
  shoppingListFirst?: boolean;
}) {
  // The shopping list is every ingredient the AI generator tagged as not
  // already on hand - never shown for a Spoonacular/user recipe, which has
  // no onHand concept at all (every ingredient there has onHand: null) -
  // minus common pantry staples, as a safety net in case the model doesn't
  // follow the prompt's instruction to always tag those on hand itself.
  const shoppingListItems = recipe.ingredients.filter(
    (ingredient) => ingredient.onHand === false && !isPantryStaple(ingredient.name)
  );

  const shoppingListSection = shoppingListItems.length > 0 && (
    <section className="mb-6 rounded-lg border bg-white p-4">
      <h2 className="mb-2 text-lg font-semibold">Shopping List</h2>
      <p className="mb-2 text-sm text-gray-500">
        Ingredients you&apos;ll need to pick up for this recipe.
      </p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
        {shoppingListItems.map((ingredient) => (
          <li key={ingredient.ingredientId}>
            {ingredient.originalText ??
              [ingredient.quantity, ingredient.unit, ingredient.name].filter(Boolean).join(" ")}
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <div className="relative mb-6 flex flex-col items-center gap-4 text-center sm:block sm:min-h-56">
        {recipe.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- external image URL (Spoonacular/Unsplash), not worth Next's image pipeline
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            className="h-56 w-56 shrink-0 rounded-lg border object-cover sm:absolute sm:left-0 sm:top-0"
          />
        )}
        <div className="mx-auto max-w-2xl">
          <h1 className="text-3xl font-bold">{recipe.title}</h1>
          <p className="mt-1 text-sm text-gray-500">{recipe.sourceLabel}</p>

          <div className="mt-4 grid grid-cols-2 gap-4 text-center text-sm sm:grid-cols-4">
            <div>
              <p className="text-gray-500">Servings</p>
              <p className="font-medium">{formatNumber(recipe.servings)}</p>
            </div>
            <div>
              <p className="text-gray-500">Ready in</p>
              <p className="font-medium">{formatNumber(recipe.readyInMinutes, " min")}</p>
            </div>
            <div>
              <p className="text-gray-500">Prep time</p>
              <p className="font-medium">{formatNumber(recipe.preparationMinutes, " min")}</p>
            </div>
            <div>
              <p className="text-gray-500">Cook time</p>
              <p className="font-medium">{formatNumber(recipe.cookingMinutes, " min")}</p>
            </div>
            <div>
              <p className="text-gray-500">Calories</p>
              <p className="font-medium">{formatNumber(recipe.calories, " kcal")}</p>
            </div>
            <div>
              <p className="text-gray-500">Protein</p>
              <p className="font-medium">{formatGrams(recipe.proteinGrams)}</p>
            </div>
            <div>
              <p className="text-gray-500">Fat</p>
              <p className="font-medium">{formatGrams(recipe.fatGrams)}</p>
            </div>
            <div>
              <p className="text-gray-500">Carbs</p>
              <p className="font-medium">{formatGrams(recipe.carbsGrams)}</p>
            </div>
          </div>

          {recipe.isAiGenerated && (
            <p className="mt-2 text-xs text-gray-400">
              Nutrition values are an AI-generated estimate and may not be fully accurate.
            </p>
          )}
        </div>
      </div>

      {shoppingListFirst && shoppingListSection}

      {recipe.summary && (
        <section className="mb-6 rounded-lg border bg-white p-4">
          <h2 className="mb-2 text-lg font-semibold">Description</h2>
          {recipe.isTrustedHtml ? (
            <div
              className="text-sm text-gray-700"
              dangerouslySetInnerHTML={{ __html: recipe.summary }}
            />
          ) : (
            <p className="whitespace-pre-wrap text-sm text-gray-700">{recipe.summary}</p>
          )}
        </section>
      )}

      {recipe.ingredients.length > 0 && (
        <section className="mb-6 rounded-lg border bg-white p-4">
          <h2 className="mb-2 text-lg font-semibold">Ingredients</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
            {recipe.ingredients.map((ingredient) => (
              <li key={ingredient.ingredientId}>
                {ingredient.originalText ??
                  [ingredient.quantity, ingredient.unit, ingredient.name]
                    .filter(Boolean)
                    .join(" ")}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!shoppingListFirst && shoppingListSection}

      <section className="mb-6 rounded-lg border bg-white p-4">
        <h2 className="mb-2 text-lg font-semibold">Instructions</h2>
        {recipe.analyzedInstructions && recipe.analyzedInstructions.length > 0 ? (
          <InstructionsChecklist instructionSets={recipe.analyzedInstructions} />
        ) : recipe.instructions ? (
          recipe.isTrustedHtml ? (
            <div
              className="text-sm text-gray-700"
              dangerouslySetInnerHTML={{ __html: recipe.instructions }}
            />
          ) : (
            <p className="whitespace-pre-wrap text-sm text-gray-700">{recipe.instructions}</p>
          )
        ) : (
          <p className="text-sm text-gray-500">No instructions available.</p>
        )}
      </section>
    </>
  );
}
