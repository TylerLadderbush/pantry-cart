"use client";

import { useState, type FormEvent } from "react";
import RecipeView, { type RecipeViewData } from "@/app/_components/recipe-view";
import RecipeGeneratingLoader from "@/app/_components/recipe-generating-loader";
import { useRecipePreview, type GeneratedRecipe } from "@/app/_components/use-recipe-preview";
import { CUISINES } from "@/lib/recipe-filters";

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

// The "surprise me" counterpart to the shopping-list page: no ingredients
// to enter at all - just pick a cuisine and (optionally) a calorie target,
// and the AI invents something new in that direction. Leaving cuisine on
// "Any" and calories blank is a fully valid, fully random request.
export default function RecipeDiscoveryForm({ heading }: { heading: string }) {
  const { pending, saving, error, preview, generate, save, dialog } = useRecipePreview();
  const [cuisine, setCuisine] = useState("");
  const [maxCalories, setMaxCalories] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await generate({
      haveIngredients: "",
      direction: cuisine ? `${cuisine} cuisine` : "",
      maxCalories: maxCalories.trim() || null,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {dialog}
      <h1 className="text-3xl font-bold">{heading}</h1>
      <p className="text-sm text-gray-600">
        Pick a cuisine and a calorie target (or leave both open) and let the AI surprise you with
        something new to cook.
      </p>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 rounded-lg border bg-white p-4"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="cuisine" className="text-sm font-medium text-gray-700">
            Cuisine
          </label>
          <select
            id="cuisine"
            value={cuisine}
            onChange={(event) => setCuisine(event.target.value)}
            className="rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-700"
          >
            <option value="">Any / surprise me</option>
            {CUISINES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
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
          <RecipeView recipe={toViewData(preview.recipe, preview.imageUrl)} />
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
