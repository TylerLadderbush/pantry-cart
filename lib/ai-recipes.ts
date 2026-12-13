import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { addFavorite } from "@/lib/favorites";
import type { GeneratedRecipe } from "@/lib/recipe-generation";

// Mirrors the shape createUserRecipe builds in lib/user-recipes.ts (same
// analyzedInstructions conversion, so the checklist UI works identically) -
// kept as its own function rather than shared, since this one also needs
// to set source: "ai" and link tags/favoriting, which createUserRecipe has
// no reason to know about.
function buildAnalyzedInstructions(steps: string[]) {
  return [{ name: "", steps: steps.map((step, index) => ({ number: index + 1, step })) }];
}

// Splits up to 5 free-form tags across cuisines/dish_types/diets - these
// are general display/future-filtering metadata, not validated against any
// fixed vocabulary, so there's no "correct" column for a given tag. Simplest
// honest approach: round-robin them across the three array columns rather
// than guessing which category each tag belongs to.
function splitTags(tags: string[]): { cuisines: string[]; dishTypes: string[]; diets: string[] } {
  const cuisines: string[] = [];
  const dishTypes: string[] = [];
  const diets: string[] = [];
  const buckets = [cuisines, dishTypes, diets];
  tags.forEach((tag, index) => {
    buckets[index % buckets.length].push(tag);
  });
  return { cuisines, dishTypes, diets };
}

// Persists a generated recipe (source = "ai") and favorites it for the
// requesting user in one call - this is the only point at which an
// AI-generated recipe ever reaches public.recipes, the table every other
// search/favorite/rating/comment query already touches. Until this is
// called, the recipe only ever existed as client-side preview state.
export async function saveGeneratedRecipe(
  userId: string,
  recipe: GeneratedRecipe,
  imageUrl: string
): Promise<string> {
  const { cuisines, dishTypes, diets } = splitTags(recipe.tags);

  const { data: row, error: insertError } = await supabaseAdmin
    .from("recipes")
    .insert({
      user_id: userId,
      source: "ai",
      title: recipe.title,
      summary: recipe.summary,
      instructions: recipe.instructions.join("\n"),
      analyzed_instructions: buildAnalyzedInstructions(recipe.instructions),
      image_url: imageUrl,
      ready_in_minutes: recipe.readyInMinutes,
      servings: recipe.servings,
      preparation_minutes: recipe.preparationMinutes,
      cooking_minutes: recipe.cookingMinutes,
      calories: recipe.calories,
      protein_grams: recipe.proteinGrams,
      fat_grams: recipe.fatGrams,
      carbs_grams: recipe.carbsGrams,
      cuisines: cuisines.length > 0 ? cuisines : null,
      dish_types: dishTypes.length > 0 ? dishTypes : null,
      diets: diets.length > 0 ? diets : null,
    })
    .select("recipe_id")
    .single();

  if (insertError || !row) {
    throw new Error(`Failed to save generated recipe: ${insertError?.message}`);
  }

  for (const ingredient of recipe.ingredients) {
    await addGeneratedRecipeIngredient(row.recipe_id, ingredient);
  }

  await addFavorite(userId, row.recipe_id);

  return row.recipe_id;
}

async function addGeneratedRecipeIngredient(
  recipeId: string,
  ingredient: { name: string; amount: string; onHand: boolean }
): Promise<void> {
  const { data: ingredientRow, error: ingredientError } = await supabaseAdmin
    .from("ingredients")
    .upsert({ name: ingredient.name }, { onConflict: "name" })
    .select("ingredient_id")
    .single();

  if (ingredientError || !ingredientRow) {
    console.error("Failed to cache ingredient:", ingredientError);
    return;
  }

  const originalText = `${ingredient.amount} ${ingredient.name}`.trim();

  const { error: linkError } = await supabaseAdmin.from("recipe_ingredients").upsert(
    {
      recipe_id: recipeId,
      ingredient_id: ingredientRow.ingredient_id,
      original_text: originalText,
      on_hand: ingredient.onHand,
    },
    { onConflict: "recipe_id,ingredient_id" }
  );

  if (linkError) {
    console.error("Failed to link recipe ingredient:", linkError);
  }
}
