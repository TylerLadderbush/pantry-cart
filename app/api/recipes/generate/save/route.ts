import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { generatedRecipeSchema, isAllowedRecipeImageUrl } from "@/lib/recipe-generation";
import { saveGeneratedRecipe } from "@/lib/ai-recipes";
import { isTextFlagged } from "@/lib/moderation";

export async function POST(request: Request) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);

  // Re-validated here, not just trusted from the client - this is a
  // system boundary (an HTTP request body), even though in the normal
  // flow it's data our own /generate route produced a moment ago. A
  // tampered or stale payload must never reach the database unchecked.
  const parsedRecipe = generatedRecipeSchema.safeParse(body?.recipe);

  // Cheaper than re-deriving the image from scratch (which doubled save
  // latency to roughly match generation itself) - rejects anything that
  // isn't actually hotlinked from Unsplash's CDN, which is the only host
  // this pipeline could ever have legitimately offered.
  if (!parsedRecipe.success || !isAllowedRecipeImageUrl(body?.imageUrl)) {
    return NextResponse.json({ message: "Invalid recipe data." }, { status: 400 });
  }

  const imageUrl = body.imageUrl;

  // Checked here, not at generation time - nothing is public until this
  // save actually happens (the preview is pure client state), so this is
  // the one point that must never let flagged content through to
  // public.recipes. The JSON schema only guarantees structure, never that
  // the actual text is appropriate.
  const moderationText = [
    parsedRecipe.data.title,
    parsedRecipe.data.summary,
    ...parsedRecipe.data.instructions,
    ...parsedRecipe.data.tags,
  ].join("\n");
  if (await isTextFlagged(moderationText)) {
    return NextResponse.json(
      { message: "This recipe can't be saved - its content was flagged as inappropriate." },
      { status: 400 }
    );
  }

  try {
    const recipeId = await saveGeneratedRecipe(session.userId, parsedRecipe.data, imageUrl);
    return NextResponse.json({ recipeId }, { status: 201 });
  } catch (error) {
    console.error("Failed to save generated recipe:", error);
    return NextResponse.json({ message: "Could not save this recipe." }, { status: 500 });
  }
}
