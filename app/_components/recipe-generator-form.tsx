"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import RecipeView, { type RecipeViewData } from "@/app/_components/recipe-view";
import { MAX_GENERATION_INPUT_LENGTH } from "@/lib/recipe-generation-limits";

type GeneratedIngredient = {
  name: string;
  amount: string;
  onHand: boolean;
};

type GeneratedRecipe = {
  title: string;
  searchTerm: string;
  dishCategory: string;
  tags: string[];
  summary: string;
  instructions: string[];
  readyInMinutes: number;
  servings: number | null;
  preparationMinutes: number | null;
  cookingMinutes: number | null;
  calories: number | null;
  proteinGrams: number | null;
  fatGrams: number | null;
  carbsGrams: number | null;
  ingredients: GeneratedIngredient[];
};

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

export default function RecipeGeneratorForm({
  heading,
  requireIngredients,
}: {
  heading: string;
  // The plain generator accepts either box filled in; the dedicated
  // shopping-list page (same underlying generate/save flow, different
  // front-end validation) requires ingredients specifically, since listing
  // what you have is the whole point of that page.
  requireIngredients: boolean;
}) {
  const router = useRouter();
  const [haveIngredients, setHaveIngredients] = useState("");
  const [direction, setDirection] = useState("");
  const [maxCalories, setMaxCalories] = useState("");
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ recipe: GeneratedRecipe; imageUrl: string } | null>(
    null
  );
  const hasUnsavedPreview = useRef(false);
  useEffect(() => {
    hasUnsavedPreview.current = preview !== null;
  }, [preview]);

  // Covers closing the tab, typing a new URL, refreshing, and back/forward -
  // real browser-level navigation.
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (hasUnsavedPreview.current) {
        event.preventDefault();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Separately covers clicking an in-app link (e.g. the header's Home/
  // Account links) - client-side route changes don't fire beforeunload,
  // and Next.js App Router has no built-in "confirm before navigating"
  // hook, so this intercepts the click itself. A capture-phase listener on
  // document runs before Next's own Link click handler (which is attached
  // during the bubble phase), so calling preventDefault/stopPropagation
  // here reliably blocks the navigation before Next ever sees the click.
  // Regenerating/saving are unaffected since those are button clicks, not
  // anchor clicks.
  useEffect(() => {
    function handleLinkClick(event: MouseEvent) {
      if (!hasUnsavedPreview.current) return;

      const anchor = (event.target as HTMLElement)?.closest("a");
      if (!anchor || anchor.pathname === window.location.pathname) return;

      const confirmed = window.confirm(
        "You'll lose this generated recipe if you leave without saving it. Leave anyway?"
      );
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    document.addEventListener("click", handleLinkClick, true);
    return () => document.removeEventListener("click", handleLinkClick, true);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (requireIngredients && !haveIngredients.trim()) {
      setError("Enter at least one ingredient you have.");
      return;
    }
    if (!requireIngredients && !haveIngredients.trim() && !direction.trim()) {
      setError("Enter at least one of: ingredients you have, or a direction for the dish.");
      return;
    }

    setPending(true);
    const res = await fetch("/api/recipes/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        haveIngredients: haveIngredients.trim(),
        direction: direction.trim(),
        maxCalories: maxCalories.trim() || null,
      }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setPending(false);

    if (!res || !res.ok) {
      setError(body?.message ?? "Something went wrong. Please try again.");
      return;
    }

    setPreview({ recipe: body.recipe, imageUrl: body.imageUrl });
  }

  async function handleSave() {
    if (!preview) return;
    setSaving(true);
    setError(null);

    const res = await fetch("/api/recipes/generate/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: preview.recipe, imageUrl: preview.imageUrl }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setSaving(false);

    if (!res || !res.ok) {
      setError(body?.message ?? "Could not save this recipe. Please try again.");
      return;
    }

    hasUnsavedPreview.current = false;
    router.push(`/recipes/${body.recipeId}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{heading}</h1>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 rounded-lg border bg-white p-4"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="haveIngredients" className="text-sm font-medium text-gray-700">
            Ingredients you have{requireIngredients ? "" : " (optional)"}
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

      {pending && (
        <div className="flex items-center justify-center rounded-lg border bg-white p-10">
          <div
            className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-green-700"
            aria-label="Generating recipe"
          />
        </div>
      )}

      {preview && !pending && (
        <div className="flex flex-col gap-6">
          <RecipeView recipe={toViewData(preview.recipe, preview.imageUrl)} />
          <button
            type="button"
            onClick={handleSave}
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
