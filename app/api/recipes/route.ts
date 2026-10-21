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
      name: typeof item?.name === "string" ? item.name.trim() : "",
      amount: typeof item?.amount === "string" ? item.amount.trim() : "",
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
  if (!title) fieldErrors.title = "Name is required.";
  if (!summary) fieldErrors.summary = "Description is required.";
  if (instructionSteps.length === 0) {
    fieldErrors.instructions = "At least one instruction step is required.";
  }
  if (readyInMinutes === null || readyInMinutes <= 0) {
    fieldErrors.readyInMinutes = "Ready time is required.";
  }
  if (ingredients.length === 0) {
    fieldErrors.ingredients = "At least one ingredient is required.";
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
