/**
 * Covers POST /api/recipes (creating a user-authored recipe). Requires
 * `npm run dev` running (see auth.test.ts). Unlike the Spoonacular-backed
 * tests elsewhere, these don't hit the real Spoonacular API at all - a
 * user recipe is fully self-contained.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { beforeAll, describe, expect, it } from "vitest";
import { testSupabase } from "../supabase-test-client";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const VALID_PASSWORD = "Sup3r$ecurePass!";

function unique() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sessionCookieFrom(response: Response): string | null {
  const raw = response.headers.get("set-cookie");
  if (!raw) return null;
  return raw.split(";")[0];
}

function drained(res: Response): Response {
  res
    .clone()
    .text()
    .catch(() => {});
  return res;
}

async function signupAndGetUser(): Promise<{
  cookie: string;
  userId: string;
  displayName: string;
}> {
  const email = `test-${unique()}@example.com`;
  const res = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    // A fresh X-Forwarded-For per call simulates a distinct real-world
    // signer-upper, so this suite's many throwaway test accounts don't
    // trip the per-IP signup rate limit.
    headers: { "Content-Type": "application/json", "X-Forwarded-For": unique() },
    body: JSON.stringify({ username: `user_${unique()}`, email, password: VALID_PASSWORD }),
  }).then(drained);
  const body = await res.json();
  return {
    cookie: sessionCookieFrom(res) ?? "",
    userId: body.user.id as string,
    displayName: body.user.display_name as string,
  };
}

// A real small webp already in the repo (used as the default avatar) -
// any valid image works for exercising the upload/resize path.
function testImageFile(): File {
  const bytes = readFileSync(join(process.cwd(), "public", "default-avatar.webp"));
  return new File([bytes], "test.webp", { type: "image/webp" });
}

function validRecipeFormData(overrides: Record<string, string> = {}): FormData {
  const formData = new FormData();
  formData.set("title", overrides.title ?? `Test Recipe ${unique()}`);
  formData.set("summary", overrides.summary ?? "A test recipe description.");
  formData.set(
    "instructions",
    overrides.instructions ?? "Step one.\nStep two.\nStep three."
  );
  formData.set("readyInMinutes", overrides.readyInMinutes ?? "30");
  formData.set(
    "ingredients",
    overrides.ingredients ?? JSON.stringify([{ name: "flour", amount: "2 cups" }])
  );
  if (!("skipImage" in overrides)) {
    formData.set("image", testImageFile());
  }
  return formData;
}

beforeAll(async () => {
  try {
    await fetch(BASE_URL, { signal: AbortSignal.timeout(3000) }).then(drained);
  } catch {
    throw new Error(
      `Could not reach ${BASE_URL}. Start the dev server first with \`npm run dev\`, then rerun \`npm test\`.`
    );
  }
});

describe("POST /api/recipes", () => {
  it("rejects an unauthenticated request with 401", async () => {
    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      body: validRecipeFormData(),
    }).then(drained);
    expect(res.status).toBe(401);
  });

  it("rejects a request missing every required field, with one error per field", async () => {
    const { cookie } = await signupAndGetUser();
    const formData = new FormData();
    formData.set("title", "");
    formData.set("summary", "");
    formData.set("instructions", "");

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.errors).toMatchObject({
      title: expect.any(String),
      summary: expect.any(String),
      instructions: expect.any(String),
      readyInMinutes: expect.any(String),
      ingredients: expect.any(String),
      image: expect.any(String),
    });
  });

  it("rejects a recipe with no ingredients", async () => {
    const { cookie } = await signupAndGetUser();
    const formData = validRecipeFormData({ ingredients: JSON.stringify([]) });

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.errors).toHaveProperty("ingredients");
  });

  it("rejects a non-image file for the image field", async () => {
    const { cookie } = await signupAndGetUser();
    const formData = validRecipeFormData();
    formData.set("image", new File([new Uint8Array([1, 2, 3])], "not-an-image.txt", {
      type: "text/plain",
    }));

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.errors).toHaveProperty("image");
  });

  it("creates a recipe with steps split into analyzed_instructions and ingredients linked", async () => {
    const { cookie, userId } = await signupAndGetUser();
    const formData = validRecipeFormData({
      title: `Pancakes ${unique()}`,
      instructions: "Mix dry ingredients.\nWhisk in milk and eggs.\nCook until golden.",
      ingredients: JSON.stringify([
        { name: "flour", amount: "2 cups" },
        { name: "milk", amount: "1.5 cups" },
      ]),
    });

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.recipeId).toBeTruthy();

    const { data: recipe, error } = await testSupabase
      .from("recipes")
      .select("source, user_id, image_url, analyzed_instructions, instructions")
      .eq("recipe_id", body.recipeId)
      .maybeSingle();

    expect(error).toBeNull();
    expect(recipe?.source).toBe("user");
    expect(recipe?.user_id).toBe(userId);
    expect(recipe?.image_url).toMatch(/^https?:\/\//);
    expect(recipe?.analyzed_instructions).toEqual([
      {
        name: "",
        steps: [
          { number: 1, step: "Mix dry ingredients." },
          { number: 2, step: "Whisk in milk and eggs." },
          { number: 3, step: "Cook until golden." },
        ],
      },
    ]);

    const { data: ingredientRows } = await testSupabase
      .from("recipe_ingredients")
      .select("original_text, ingredients(name)")
      .eq("recipe_id", body.recipeId);

    expect(ingredientRows?.length).toBe(2);
    const names = ingredientRows?.map((row) => (row.ingredients as unknown as { name: string }).name);
    expect(names).toContain("flour");
    expect(names).toContain("milk");

    await testSupabase.from("recipes").delete().eq("recipe_id", body.recipeId);
  });

  it("accepts optional macro and timing fields and stores them", async () => {
    const { cookie } = await signupAndGetUser();
    const formData = validRecipeFormData();
    formData.set("servings", "6");
    formData.set("preparationMinutes", "10");
    formData.set("cookingMinutes", "20");
    formData.set("calories", "350");
    formData.set("proteinGrams", "12");
    formData.set("fatGrams", "9");
    formData.set("carbsGrams", "40");

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();
    expect(res.status).toBe(201);

    const { data: recipe } = await testSupabase
      .from("recipes")
      .select("servings, preparation_minutes, cooking_minutes, calories, protein_grams, fat_grams, carbs_grams")
      .eq("recipe_id", body.recipeId)
      .maybeSingle();

    expect(recipe).toMatchObject({
      servings: 6,
      preparation_minutes: 10,
      cooking_minutes: 20,
      calories: 350,
      protein_grams: 12,
      fat_grams: 9,
      carbs_grams: 40,
    });

    await testSupabase.from("recipes").delete().eq("recipe_id", body.recipeId);
  });

  it("omitting optional fields leaves them null rather than defaulting to zero", async () => {
    const { cookie } = await signupAndGetUser();
    const formData = validRecipeFormData();

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();
    expect(res.status).toBe(201);

    const { data: recipe } = await testSupabase
      .from("recipes")
      .select("servings, preparation_minutes, cooking_minutes, calories")
      .eq("recipe_id", body.recipeId)
      .maybeSingle();

    expect(recipe).toMatchObject({
      servings: null,
      preparation_minutes: null,
      cooking_minutes: null,
      calories: null,
    });

    await testSupabase.from("recipes").delete().eq("recipe_id", body.recipeId);
  });

  it("renders on the recipe detail page exactly like a Spoonacular recipe, as plain text (not HTML)", async () => {
    const { cookie, displayName } = await signupAndGetUser();
    const title = `Rendered Recipe ${unique()}`;
    const formData = validRecipeFormData({
      title,
      summary: "<b>This should NOT render as bold</b>",
    });

    const createRes = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const created = await createRes.json();

    const pageRes = await fetch(`${BASE_URL}/recipes/${created.recipeId}`, {
      headers: { Cookie: cookie },
    }).then(drained);
    const html = await pageRes.text();

    expect(pageRes.status).toBe(200);
    expect(html).toContain(title);
    expect(html).toContain(`By ${displayName}`);
    // Rendered as escaped text, not interpreted HTML - a real <b> tag from
    // Spoonacular is trusted, but user-submitted text never is.
    expect(html).toContain("&lt;b&gt;This should NOT render as bold&lt;/b&gt;");

    await testSupabase.from("recipes").delete().eq("recipe_id", created.recipeId);
  });

  it("rejects more than 20 ingredients", async () => {
    const { cookie } = await signupAndGetUser();
    const tooManyIngredients = Array.from({ length: 21 }, (_, i) => ({
      name: `ingredient-${i}`,
      amount: "1",
    }));
    const formData = validRecipeFormData({ ingredients: JSON.stringify(tooManyIngredients) });

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.errors).toHaveProperty("ingredients");
  });

  it("rejects more than 20 instruction steps", async () => {
    const { cookie } = await signupAndGetUser();
    const tooManySteps = Array.from({ length: 21 }, (_, i) => `Step ${i}.`).join("\n");
    const formData = validRecipeFormData({ instructions: tooManySteps });

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.errors).toHaveProperty("instructions");
  });

  it("rejects a title longer than 200 characters", async () => {
    const { cookie } = await signupAndGetUser();
    const formData = validRecipeFormData({ title: "a".repeat(201) });

    const res = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: cookie },
      body: formData,
    }).then(drained);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.errors).toHaveProperty("title");
  });
});
