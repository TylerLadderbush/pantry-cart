import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { checkAndLogGenerationAttempt, DAILY_GENERATION_LIMIT } from "@/lib/recipe-generation-limit";
import { MAX_GENERATION_INPUT_LENGTH } from "@/lib/recipe-generation-limits";
import { generateRecipe, resolveRecipeImageUrl } from "@/lib/recipe-generation";

export async function POST(request: Request) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const haveIngredients =
    typeof body?.haveIngredients === "string" ? body.haveIngredients.trim() : "";
  const direction = typeof body?.direction === "string" ? body.direction.trim() : "";

  // No "at least one of these is required" check here on purpose - the
  // discovery form (cuisine + calories, no ingredients) can validly submit
  // both haveIngredients and direction empty (cuisine left on "Any", no
  // calorie target) for a fully random recipe; generateRecipe already
  // handles that fully-empty case. The shopping-list form enforces
  // ingredients client-side instead, since listing what's on hand is the
  // whole point of that page specifically.
  if (
    haveIngredients.length > MAX_GENERATION_INPUT_LENGTH ||
    direction.length > MAX_GENERATION_INPUT_LENGTH
  ) {
    return NextResponse.json(
      { message: `Each field must be ${MAX_GENERATION_INPUT_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  let maxCalories: number | null = null;
  if (body?.maxCalories !== undefined && body?.maxCalories !== null && body?.maxCalories !== "") {
    const parsed = Number(body.maxCalories);
    // A sane range for a user-requested per-serving target (not tied to
    // the generation schema's own calorie bound anymore - see
    // lib/recipe-generation.ts, which now computes calories from the
    // ingredients rather than schema-bounding a single guessed value).
    // Rejecting outside this range avoids silently clamping to something
    // other than what the user actually asked for.
    if (!Number.isFinite(parsed) || parsed < 50 || parsed > 1200) {
      return NextResponse.json(
        { message: "Max calories must be a number between 50 and 1200." },
        { status: 400 }
      );
    }
    maxCalories = Math.round(parsed);
  }

  const { allowed } = await checkAndLogGenerationAttempt(session.userId);
  if (!allowed) {
    return NextResponse.json(
      { message: `You've reached today's limit of ${DAILY_GENERATION_LIMIT} generations. Try again after midnight Eastern.` },
      { status: 429 }
    );
  }

  try {
    const recipe = await generateRecipe({
      haveIngredients: haveIngredients || null,
      direction: direction || null,
      maxCalories,
    });

    const imageUrl = await resolveRecipeImageUrl(recipe.searchTerm, recipe.dishCategory);

    return NextResponse.json({ recipe, imageUrl });
  } catch (error) {
    console.error("Recipe generation failed:", error);
    return NextResponse.json(
      { message: "Something went wrong generating a recipe. Please try again." },
      { status: 502 }
    );
  }
}
