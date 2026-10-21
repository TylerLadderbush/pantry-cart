import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type IngredientInput = {
  name: string;
  // Free-text amount/description (e.g. "2 cups, sifted") - stored as-is in
  // original_text alongside the name. There's no reliable way to parse a
  // structured quantity/unit out of arbitrary user text the way
  // Spoonacular's own API does for us, so quantity/unit are left null for
  // every user-recipe ingredient rather than guessing.
  amount: string;
};

export type CreateUserRecipeInput = {
  userId: string;
  title: string;
  summary: string;
  instructionSteps: string[];
  imageUrl: string;
  readyInMinutes: number;
  servings: number | null;
  preparationMinutes: number | null;
  cookingMinutes: number | null;
  calories: number | null;
  proteinGrams: number | null;
  fatGrams: number | null;
  carbsGrams: number | null;
  ingredients: IngredientInput[];
};

// Mirrors Spoonacular's analyzedInstructions shape (a list of named
// instruction sets, each a list of numbered steps) so the recipe detail
// page's checklist component works identically for user recipes - a user
// recipe just always has exactly one unnamed set.
function buildAnalyzedInstructions(steps: string[]) {
  return [{ name: "", steps: steps.map((step, index) => ({ number: index + 1, step })) }];
}

export async function createUserRecipe(input: CreateUserRecipeInput): Promise<string> {
  const { data: recipe, error: insertError } = await supabaseAdmin
    .from("recipes")
    .insert({
      user_id: input.userId,
      source: "user",
      title: input.title,
      summary: input.summary,
      instructions: input.instructionSteps.join("\n"),
      analyzed_instructions: buildAnalyzedInstructions(input.instructionSteps),
      image_url: input.imageUrl,
      ready_in_minutes: input.readyInMinutes,
      servings: input.servings,
      preparation_minutes: input.preparationMinutes,
      cooking_minutes: input.cookingMinutes,
      calories: input.calories,
      protein_grams: input.proteinGrams,
      fat_grams: input.fatGrams,
      carbs_grams: input.carbsGrams,
    })
    .select("recipe_id")
    .single();

  if (insertError || !recipe) {
    throw new Error(`Failed to create recipe: ${insertError?.message}`);
  }

  for (const ingredient of input.ingredients) {
    await addUserRecipeIngredient(recipe.recipe_id, ingredient);
  }

  return recipe.recipe_id;
}

async function addUserRecipeIngredient(recipeId: string, ingredient: IngredientInput): Promise<void> {
  const { data: ingredientRow, error: ingredientError } = await supabaseAdmin
    .from("ingredients")
    .upsert({ name: ingredient.name }, { onConflict: "name" })
    .select("ingredient_id")
    .single();

  if (ingredientError || !ingredientRow) {
    console.error("Failed to cache ingredient:", ingredientError);
    return;
  }

  const originalText = ingredient.amount ? `${ingredient.amount} ${ingredient.name}`.trim() : ingredient.name;

  const { error: linkError } = await supabaseAdmin.from("recipe_ingredients").upsert(
    { recipe_id: recipeId, ingredient_id: ingredientRow.ingredient_id, original_text: originalText },
    { onConflict: "recipe_id,ingredient_id" }
  );

  if (linkError) {
    console.error("Failed to link recipe ingredient:", linkError);
  }
}
