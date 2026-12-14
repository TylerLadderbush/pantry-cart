"use client";

import { useState, type FormEvent } from "react";
import RecipeView, { type RecipeViewData } from "@/app/_components/recipe-view";
import RecipeGeneratingLoader from "@/app/_components/recipe-generating-loader";
import { useRecipePreview, type GeneratedRecipe } from "@/app/_components/use-recipe-preview";
import { MAX_GENERATION_INPUT_LENGTH } from "@/lib/recipe-generation-limits";

function toViewData(recipe: GeneratedRecipe, imageUrl: string): RecipeViewData {
  return {
    title: recipe.title,
    imageUrl,
    sourceLabel: "Created by PantryCart AI",
    // AI output is never trusted as HTML, same reasoning as user-submitted
    // text - only Spoonacular's own author-formatted HTML is trusted.
    isTrustedHtml: false,
    isAiGenerated: true,
    summary: recipe.summary,
    instructions: null,
    analyzedInstructions: [
      { name: "", steps: recipe.instructions.map((step, index) => ({ number: index + 1, step })) },
    ],
    servings: recipe.servings,
    readyInMinutes: recipe.readyInMinutes,
    preparationMinutes: recipe.preparationMinutes,
    cookingMinutes: recipe.cookingMinutes,
    calories: recipe.calories,
    proteinGrams: recipe.proteinGrams,
    fatGrams: recipe.fatGrams,
    carbsGrams: recipe.carbsGrams,
    ingredients: recipe.ingredients.map((ingredient, index) => ({
      ingredientId: String(index),
      name: ingredient.name,
      quantity: null,
      unit: null,
      originalText: `${ingredient.amount} ${ingredient.name}`.trim(),
      onHand: ingredient.onHand,
    })),
  };
}

// The shopping-list page: the user lists what they already have (and
// optionally a direction for the dish), and the whole point of the result
// is the list of what they still need to buy - see RecipeView's
// shoppingListFirst prop, which puts that list ahead of the recipe itself.
export default function RecipeGeneratorForm({ heading }: { heading: string }) {
  const { pending, saving, error, setError, preview, generate, save, dialog } = useRecipePreview();
  const [haveIngredients, setHaveIngredients] = useState("");
  const [direction, setDirection] = useState("");
  const [maxCalories, setMaxCalories] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!haveIngredients.trim()) {
      setError("Enter at least one ingredient you have.");
      return;
    }

    await generate({
      haveIngredients: haveIngredients.trim(),
      direction: direction.trim(),
      maxCalories: maxCalories.trim() || null,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {dialog}
      <h1 className="text-3xl font-bold">{heading}</h1>
      <p className="text-sm text-gray-600">
        Tell us what you already have and we&apos;ll build a recipe around it, plus a short list
        of anything else you&apos;ll need to pick up.
      </p>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 rounded-lg border bg-white p-4"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="haveIngredients" className="text-sm font-medium text-gray-700">
            Ingredients you have
          </label>
          <input
            id="haveIngredients"
            type="text"
            value={haveIngredients}
            onChange={(event) => setHaveIngredients(event.target.value)}
            placeholder="e.g. chicken, rice"
            maxLength={MAX_GENERATION_INPUT_LENGTH}
            className="rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-700"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="direction" className="text-sm font-medium text-gray-700">
            Direction for the dish (optional)
          </label>
          <input
            id="direction"
            type="text"
            value={direction}
            onChange={(event) => setDirection(event.target.value)}
            placeholder="e.g. something italian"
            maxLength={MAX_GENERATION_INPUT_LENGTH}
            className="rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-700"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="maxCalories" className="text-sm font-medium text-gray-700">
            Max calories (optional)
          </label>
          <input
            id="maxCalories"
            type="number"
            min="50"
            max="1200"
            value={maxCalories}
            onChange={(event) => setMaxCalories(event.target.value)}
            placeholder="e.g. 500"
            className="rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-700"
          />
        </div>

        <button
          type="submit"
          disabled={pending}
          className="self-start rounded-lg bg-green-700 px-6 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
        >
          {pending ? "Generating..." : preview ? "Generate another" : "Generate"}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {pending && <RecipeGeneratingLoader />}

      {preview && !pending && (
        <div className="flex flex-col gap-6">
          <RecipeView recipe={toViewData(preview.recipe, preview.imageUrl)} shoppingListFirst />
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="self-start rounded-lg bg-green-700 px-6 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save this recipe"}
          </button>
        </div>
      )}
    </div>
  );
}
