import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

const SPOONACULAR_SEARCH_URL = "https://api.spoonacular.com/recipes/complexSearch";

const apiKey = process.env.SPOONACULAR_API_KEY;
if (!apiKey) {
  throw new Error("SPOONACULAR_API_KEY environment variable is not set.");
}

// Next's own fetch cache for the exact same search for an hour - a cheap
// first line of defense, though on serverless it's per-instance and not
// guaranteed to persist between requests. The database cache below (via
// public.recipes) is what actually persists indefinitely and is shared
// across every instance and every user.
const CACHE_SECONDS = 60 * 60;

export type RecipeSearchParams = {
  query?: string;
  cuisine?: string;
  diet?: string;
  intolerances?: string;
  maxCalories?: number;
  number?: number;
  offset?: number;
};

export type RecipeSummary = {
  // Spoonacular's own numeric id - null for a user-created recipe, which
  // has no such thing. Display/dedup code should key off recipeId instead
  // (always unique regardless of source), not this.
  id: number | null;
  // Our own internal recipes.recipe_id - what favorites/ratings/comments
  // actually reference, as opposed to `id` (spoonacular_id), which only
  // identifies the recipe to Spoonacular. Null on the rare occasion the
  // upsert that would have assigned it failed (see cacheRecipes) - callers
  // should treat a null recipeId as "can't be favorited yet". Always set
  // for a user-created recipe - there's no equivalent lazy-caching step
  // that could fail to assign one.
  recipeId: string | null;
  title: string;
  image: string | null;
};

type SpoonacularResult = {
  id: number;
  title: string;
  image: string | null;
};

export async function searchRecipes(params: RecipeSearchParams): Promise<RecipeSummary[]> {
  const requestedNumber = params.number ?? 20;
  const offset = params.offset ?? 0;

  // Our own data (user-created and AI-generated recipes alike) ranks ahead
  // of Spoonacular's, for every search (not just the empty/default view) -
  // "our data first." They're treated as a single virtual list placed
  // before Spoonacular's results, so a given page can be all our own data,
  // all Spoonacular, or a mix spanning the boundary between them,
  // depending on how many of our own recipes match and where this page's
  // offset falls. An AI-generated recipe only ever exists here at all once
  // someone has favorited it (that's the only path that creates one - see
  // lib/ai-recipes.ts), but once it does, it's searchable the same as any
  // other recipe of ours.
  const ownRecipes = await getMatchingOwnRecipes(params);

  if (offset < ownRecipes.length) {
    const ownSlice = ownRecipes.slice(offset, offset + requestedNumber);
    const remaining = requestedNumber - ownSlice.length;
    if (remaining <= 0) {
      return ownSlice;
    }
    const spoonacularResults = await searchSpoonacularWithCache(params, remaining, 0);
    return [...ownSlice, ...spoonacularResults];
  }

  const spoonacularOffset = offset - ownRecipes.length;
  return await searchSpoonacularWithCache(params, requestedNumber, spoonacularOffset);
}

async function getMatchingOwnRecipes(params: RecipeSearchParams): Promise<RecipeSummary[]> {
  // No stored data to verify one of our own recipes against an intolerance
  // filter (no such column exists for either source) - same reasoning as
  // the Spoonacular cache not being trusted for a filtered search: never
  // show one here rather than risk a false "safe" match on an allergy
  // filter.
  if (params.intolerances) {
    return [];
  }

  let query = supabaseAdmin
    .from("recipes")
    .select("recipe_id, title, image_url, created_at")
    .in("source", ["user", "ai"])
    .is("hidden_at", null);

  if (params.query) {
    query = query.ilike("title", `%${params.query}%`);
  }
  if (params.cuisine) {
    query = query.contains("cuisines", [params.cuisine]);
  }
  if (params.diet) {
    query = query.contains("diets", [params.diet]);
  }
  if (params.maxCalories) {
    // Unlike intolerances, every one of our own recipes already has a real
    // (if sometimes null) calories value stored - a null-calorie row just
    // never matches a `lte` comparison, which is the right call: better to
    // leave a recipe out than show one as satisfying a calorie limit we
    // don't actually know it meets.
    query = query.lte("calories", params.maxCalories);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  const ratingByRecipeId = await getLocalRatingAverages(data.map((row) => row.recipe_id as string));

  // Most popular (by our own users' ratings, never Spoonacular's score -
  // these rows don't have one anyway) first. Still never crosses into
  // Spoonacular's results, which getMatchingOwnRecipes's caller always
  // places after this entire list regardless of rating - "our data first"
  // is a hard partition, this only changes the order within it. Recipes
  // with no local ratings yet sort after every rated one (average 0, which
  // is strictly below a real 1-5 average), tie-broken by rating count (more
  // reviews first) and then by recency - the original default order -
  // among recipes rated identically or not at all.
  const sorted = [...data].sort((a, b) => {
    const ratingA = ratingByRecipeId.get(a.recipe_id as string) ?? { average: 0, count: 0 };
    const ratingB = ratingByRecipeId.get(b.recipe_id as string) ?? { average: 0, count: 0 };
    if (ratingB.average !== ratingA.average) return ratingB.average - ratingA.average;
    if (ratingB.count !== ratingA.count) return ratingB.count - ratingA.count;
    return (
      new Date(b.created_at as string).getTime() - new Date(a.created_at as string).getTime()
    );
  });

  return sorted.map((row) => ({
    id: null,
    recipeId: row.recipe_id as string,
    title: row.title,
    image: row.image_url,
  }));
}

// Local-only average rating per recipe (never falls back to
// spoonacular_score, unlike lib/ratings.ts's summarizeRatings) - these are
// always our own user/ai recipes, which never have a spoonacular_score to
// begin with, and the whole point of this sort is ranking by our own
// users' opinions specifically.
async function getLocalRatingAverages(
  recipeIds: string[]
): Promise<Map<string, { average: number; count: number }>> {
  const result = new Map<string, { average: number; count: number }>();
  if (recipeIds.length === 0) {
    return result;
  }

  const { data, error } = await supabaseAdmin
    .from("recipe_ratings")
    .select("recipe_id, rating")
    .in("recipe_id", recipeIds);
  if (error || !data) {
    return result;
  }

  const totals = new Map<string, { sum: number; count: number }>();
  for (const row of data) {
    const recipeId = row.recipe_id as string;
    const entry = totals.get(recipeId) ?? { sum: 0, count: 0 };
    entry.sum += row.rating as number;
    entry.count += 1;
    totals.set(recipeId, entry);
  }

  for (const [recipeId, { sum, count }] of totals) {
    result.set(recipeId, { average: Math.round((sum / count) * 10) / 10, count });
  }

  return result;
}

// Only trust our own cache for the first batch (offset 0) of a plain-text
// search with no filters. Two reasons: Spoonacular's basic search response
// (what fetchFromSpoonacular stores) doesn't include cuisine/diet/
// intolerance data per recipe, so we can't verify a cached recipe still
// satisfies a filtered search; and our cache has no stable, Spoonacular-
// matching sort order to make "page 2 of cached results" meaningful, so
// every infinite-scroll batch past the first always goes straight to
// Spoonacular (still caching whatever comes back for future reuse).
async function searchSpoonacularWithCache(
  params: RecipeSearchParams,
  number: number,
  offset: number
): Promise<RecipeSummary[]> {
  const hasFilters = Boolean(params.cuisine || params.diet || params.intolerances || params.maxCalories);

  if (params.query && !hasFilters && offset === 0) {
    const cached = await getCachedRecipesByTitle(params.query, number);
    if (cached.length >= number) {
      return cached;
    }
  }

  const results = await fetchFromSpoonacular(params, number, offset);
  return await cacheRecipes(results);
}

async function getCachedRecipesByTitle(query: string, limit: number): Promise<RecipeSummary[]> {
  const { data, error } = await supabaseAdmin
    .from("recipes")
    .select("recipe_id, spoonacular_id, title, image_url")
    .eq("source", "spoonacular")
    .is("hidden_at", null)
    .ilike("title", `%${query}%`)
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: row.spoonacular_id as number,
    recipeId: row.recipe_id as string,
    title: row.title,
    image: row.image_url,
  }));
}

async function fetchFromSpoonacular(
  params: RecipeSearchParams,
  number: number,
  offset: number
): Promise<SpoonacularResult[]> {
  const url = new URL(SPOONACULAR_SEARCH_URL);
  url.searchParams.set("apiKey", apiKey as string);
  url.searchParams.set("number", String(number));
  url.searchParams.set("offset", String(offset));
  if (params.query) url.searchParams.set("query", params.query);
  if (params.cuisine) url.searchParams.set("cuisine", params.cuisine);
  if (params.diet) url.searchParams.set("diet", params.diet);
  if (params.intolerances) url.searchParams.set("intolerances", params.intolerances);
  if (params.maxCalories) url.searchParams.set("maxCalories", String(params.maxCalories));

  const res = await fetch(url.toString(), {
    next: { revalidate: CACHE_SECONDS },
  });

  if (!res.ok) {
    throw new Error(`Spoonacular API request failed with status ${res.status}`);
  }

  const data = await res.json();
  const results: unknown = data.results;

  if (!Array.isArray(results)) {
    return [];
  }

  return results.map((recipe) => ({
    id: recipe.id,
    title: recipe.title,
    image: recipe.image ?? null,
  }));
}

// Upserts by spoonacular_id so a recipe that resurfaces in a later search
// updates the existing cached row instead of creating a duplicate, and
// returns each recipe's recipe_id (read back via .select()) so callers can
// favorite/rate/comment on it. Failures here are logged but never thrown -
// caching is a performance optimization, not something that should break a
// search response if it fails - but that does mean recipeId comes back null
// for every recipe in that batch, since without a cached row there's no
// internal id to favorite against yet.
async function cacheRecipes(recipes: SpoonacularResult[]): Promise<RecipeSummary[]> {
  if (recipes.length === 0) {
    return [];
  }

  const rows = recipes.map((recipe) => ({
    spoonacular_id: recipe.id,
    source: "spoonacular" as const,
    title: recipe.title,
    image_url: recipe.image,
  }));

  const { data, error } = await supabaseAdmin
    .from("recipes")
    .upsert(rows, { onConflict: "spoonacular_id" })
    .select("recipe_id, spoonacular_id");

  if (error || !data) {
    console.error("Failed to cache recipes:", error);
    return recipes.map((recipe) => ({ ...recipe, recipeId: null }));
  }

  const recipeIdBySpoonacularId = new Map(data.map((row) => [row.spoonacular_id, row.recipe_id]));
  return recipes.map((recipe) => ({
    ...recipe,
    recipeId: recipeIdBySpoonacularId.get(recipe.id) ?? null,
  }));
}
