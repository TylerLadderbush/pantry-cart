import "server-only";

const UNSPLASH_SEARCH_URL = "https://api.unsplash.com/search/photos";
// Widened from 5 - a generic dish name (e.g. "roasted potatoes") often has
// its single best-matching photo reused across many different recipes
// with similar search terms. A bigger pool gives resolveRecipeImageUrl
// (lib/recipe-generation.ts) more verified-good candidates to fall through
// to when the top choice is already in use by another recipe. Unsplash's
// documented max per_page is 30.
const CANDIDATES_PER_SEARCH = 10;

const accessKey = process.env.UNSPLASH_ACCESS_KEY;
if (!accessKey) {
  throw new Error("UNSPLASH_ACCESS_KEY environment variable is not set.");
}

// Searches the plain dish name/category (e.g. "chicken burrito"), not the
// AI's creative title - see lib/recipe-generation.ts, which is what
// actually decides what to pass in here. Returns the raw candidate URLs;
// picking which one (if any) is a good match happens separately, in the
// vision-verification step.
export async function searchUnsplashImages(query: string): Promise<string[]> {
  const url = new URL(UNSPLASH_SEARCH_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", String(CANDIDATES_PER_SEARCH));
  url.searchParams.set("orientation", "squarish");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Client-ID ${accessKey}` },
    // Image search results for a common dish name don't change
    // meaningfully hour to hour - cache for a day, same treatment as
    // Spoonacular's own recipe detail cache.
    next: { revalidate: 60 * 60 * 24 },
  });

  if (!res.ok) {
    throw new Error(`Unsplash search failed with status ${res.status}`);
  }

  const data = await res.json();
  const results: unknown = data.results;
  if (!Array.isArray(results)) {
    return [];
  }

  return results
    .map((photo) => photo?.urls?.regular)
    .filter((url): url is string => typeof url === "string");
}
