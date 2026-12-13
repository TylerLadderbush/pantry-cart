// Ingredients common enough that a user is always assumed to have them -
// used in two places: the AI generator's own prompt (lib/recipe-generation.ts,
// telling the model to always tag these onHand regardless of what the user
// listed) and as a safety-net filter on the rendered Shopping List
// (app/_components/recipe-view.tsx), in case the model doesn't comply.
// Deliberately not marked "server-only" - RecipeView is also rendered from
// a client component (the generator's unsaved preview).
export const PANTRY_STAPLES = ["salt", "pepper", "oil", "butter", "water"];

// Whole-word match (via \b), not a plain substring check - "boiled egg"
// contains the letters "oil" but isn't olive oil, and "buttermilk" isn't
// butter, so a naive .includes() would wrongly exclude both.
export function isPantryStaple(ingredientName: string): boolean {
  return PANTRY_STAPLES.some((staple) => new RegExp(`\\b${staple}\\b`, "i").test(ingredientName));
}
