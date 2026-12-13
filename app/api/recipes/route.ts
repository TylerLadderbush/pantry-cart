import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import {
  uploadRecipeImage,
  InvalidImageError,
  ALLOWED_RECIPE_IMAGE_MIME_TYPES,
  MAX_RECIPE_IMAGE_UPLOAD_BYTES,
  formatMaxRecipeImageSize,
} from "@/lib/recipe-image";
import { createUserRecipe, type IngredientInput } from "@/lib/user-recipes";

// Mirrors the AI generator's own schema bounds (lib/recipe-generation.ts)
// for the array lengths, for consistency between the two ways a recipe
// enters public.recipes - a human can of course type more than this, but
// the point is bounding worst-case size (each ingredient is its own pair
// of DB round-trips in createUserRecipe), not accommodating every real
// recipe's exact ingredient count.
const MAX_TITLE_LENGTH = 200;
const MAX_SUMMARY_LENGTH = 2000;
const MAX_INSTRUCTION_STEPS = 20;
const MAX_INSTRUCTION_STEP_LENGTH = 2000;
const MAX_INGREDIENTS = 20;
const MAX_INGREDIENT_NAME_LENGTH = 200;
const MAX_INGREDIENT_AMOUNT_LENGTH = 100;

function parseNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseIngredients(value: FormDataEntryValue | null): IngredientInput[] {
  if (typeof value !== "string") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((item) => ({
      name: typeof item?.name === "string" ? item.name.trim().slice(0, MAX_INGREDIENT_NAME_LENGTH) : "",
      amount:
        typeof item?.amount === "string" ? item.amount.trim().slice(0, MAX_INGREDIENT_AMOUNT_LENGTH) : "",
    }))
    .filter((ingredient) => ingredient.name.length > 0);
}

export async function POST(request: Request) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ message: "Invalid form data." }, { status: 400 });
  }

  const title = (formData.get("title") as string | null)?.trim() ?? "";
  const summary = (formData.get("summary") as string | null)?.trim() ?? "";
  const rawInstructions = (formData.get("instructions") as string | null) ?? "";
  const image = formData.get("image");
  const readyInMinutes = parseNumber(formData.get("readyInMinutes"));
  const ingredients = parseIngredients(formData.get("ingredients"));

  const instructionSteps = rawInstructions
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const fieldErrors: Record<string, string> = {};
  if (!title) {
    fieldErrors.title = "Name is required.";
  } else if (title.length > MAX_TITLE_LENGTH) {
    fieldErrors.title = `Name must be ${MAX_TITLE_LENGTH} characters or fewer.`;
  }
  if (!summary) {
    fieldErrors.summary = "Description is required.";
  } else if (summary.length > MAX_SUMMARY_LENGTH) {
    fieldErrors.summary = `Description must be ${MAX_SUMMARY_LENGTH} characters or fewer.`;
  }
  if (instructionSteps.length === 0) {
    fieldErrors.instructions = "At least one instruction step is required.";
  } else if (instructionSteps.length > MAX_INSTRUCTION_STEPS) {
    fieldErrors.instructions = `At most ${MAX_INSTRUCTION_STEPS} instruction steps are allowed.`;
  } else if (instructionSteps.some((step) => step.length > MAX_INSTRUCTION_STEP_LENGTH)) {
    fieldErrors.instructions = `Each instruction step must be ${MAX_INSTRUCTION_STEP_LENGTH} characters or fewer.`;
  }
  if (readyInMinutes === null || readyInMinutes <= 0) {
    fieldErrors.readyInMinutes = "Ready time is required.";
  }
  if (ingredients.length === 0) {
    fieldErrors.ingredients = "At least one ingredient is required.";
  } else if (ingredients.length > MAX_INGREDIENTS) {
    fieldErrors.ingredients = `At most ${MAX_INGREDIENTS} ingredients are allowed.`;
  }

  if (!(image instanceof File) || image.size === 0) {
    fieldErrors.image = "An image is required.";
  } else if (!ALLOWED_RECIPE_IMAGE_MIME_TYPES.includes(image.type)) {
    fieldErrors.image = "Please upload a PNG, JPEG, or WebP image.";
  } else if (image.size > MAX_RECIPE_IMAGE_UPLOAD_BYTES) {
    fieldErrors.image = `Image must be smaller than ${formatMaxRecipeImageSize()}.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ errors: fieldErrors }, { status: 400 });
  }

  let imageUrl: string;
  try {
    imageUrl = await uploadRecipeImage(image as File);
  } catch (error) {
    if (error instanceof InvalidImageError) {
      return NextResponse.json({ errors: { image: error.message } }, { status: 400 });
    }
    console.error("Recipe image upload failed:", error);
    return NextResponse.json({ message: "Could not upload the image." }, { status: 500 });
  }

  try {
    const recipeId = await createUserRecipe({
      userId: session.userId,
      title,
      summary,
      instructionSteps,
      imageUrl,
      readyInMinutes: readyInMinutes as number,
      servings: parseNumber(formData.get("servings")),
      preparationMinutes: parseNumber(formData.get("preparationMinutes")),
      cookingMinutes: parseNumber(formData.get("cookingMinutes")),
      calories: parseNumber(formData.get("calories")),
      proteinGrams: parseNumber(formData.get("proteinGrams")),
      fatGrams: parseNumber(formData.get("fatGrams")),
      carbsGrams: parseNumber(formData.get("carbsGrams")),
      ingredients,
    });

    return NextResponse.json({ recipeId }, { status: 201 });
  } catch (error) {
    console.error("Failed to create recipe:", error);
    return NextResponse.json({ message: "Could not create the recipe." }, { status: 500 });
  }
}
