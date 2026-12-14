"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type MyRecipe = {
  recipeId: string;
  title: string;
  image: string | null;
  isAiGenerated: boolean;
};

export default function MyRecipesSection({
  initialRecipes,
}: {
  initialRecipes: MyRecipe[];
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const visibleRecipes = useMemo(() => {
    if (!query.trim()) return initialRecipes;
    const needle = query.trim().toLowerCase();
    return initialRecipes.filter((recipe) => recipe.title.toLowerCase().includes(needle));
  }, [initialRecipes, query]);

  return (
    <div className="ml-20 max-w-3xl">
      <div className="mb-4 flex items-center gap-3">
        <h2 className="text-2xl font-bold">My Recipes</h2>
        {!searchOpen && (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="rounded-lg border bg-white/70 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Search
          </button>
        )}
      </div>

      {searchOpen && (
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search your recipes..."
          className="mb-4 w-full rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-700"
        />
      )}

      <div className="flex flex-col gap-4 rounded-lg border p-4">
        {initialRecipes.length === 0 && (
          <p className="text-sm text-gray-500">
            You haven&apos;t created any recipes yet - try{" "}
            <Link href="/recipes/new" className="font-medium text-green-700 underline">
              creating one
            </Link>{" "}
            or{" "}
            <Link href="/recipes/generate" className="font-medium text-green-700 underline">
              generating one
            </Link>
            .
          </p>
        )}

        {initialRecipes.length > 0 && visibleRecipes.length === 0 && (
          <p className="text-sm text-gray-500">No recipes match &quot;{query}&quot;.</p>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {visibleRecipes.map((recipe) => (
            <Link
              key={recipe.recipeId}
              href={`/recipes/${recipe.recipeId}`}
              className="overflow-hidden rounded-lg border bg-white"
            >
              <div className="aspect-square bg-gray-200">
                {recipe.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- external image URL (Unsplash/user-uploaded), not worth Next's image pipeline for a small thumbnail grid
                  <img
                    src={recipe.image}
                    alt={recipe.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="px-3 py-2">
                <p className="text-sm font-medium text-gray-900">{recipe.title}</p>
                {recipe.isAiGenerated && <p className="text-xs text-gray-500">AI generated</p>}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
