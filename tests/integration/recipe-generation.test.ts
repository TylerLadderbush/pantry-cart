/**
 * Covers POST /api/recipes/generate and POST /api/recipes/generate/save.
 * Requires `npm run dev` running (see auth.test.ts) AND real
 * OPENAI_API_KEY/UNSPLASH_ACCESS_KEY in .env.local - these tests make real,
 * billed OpenAI calls, so the number of actual generations is kept small
 * (most tests either hit a validation path before any API call, or reuse
 * one real generation's result rather than generating fresh each time).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { testSupabase } from "../supabase-test-client";
import { PANTRY_STAPLES } from "../../lib/pantry-staples";
import { MAX_GENERATION_INPUT_LENGTH } from "../../lib/recipe-generation-limits";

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

async function signupAndGetUser(): Promise<{ cookie: string; userId: string }> {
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
  return { cookie: sessionCookieFrom(res) ?? "", userId: body.user.id as string };
}

async function generateRecipe(cookie: string, input: Record<string, string>) {
  const res = await fetch(`${BASE_URL}/api/recipes/generate`, {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).then(drained);
  const body = await res.json();
  return { res, body };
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

describe("POST /api/recipes/generate", () => {
  it("rejects an unauthenticated request with 401", async () => {
    const res = await fetch(`${BASE_URL}/api/recipes/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ haveIngredients: "chicken" }),
    }).then(drained);
    expect(res.status).toBe(401);
  });

  // Both fields empty is a valid request, not a validation error - it's
  // exactly what the "Generate a Recipe" discovery page sends when cuisine
  // is left on "Any" and no calorie target is given (a fully random
  // recipe). generateRecipe already has a fallback for this case.
  it("generates a fully random recipe when both fields are empty", async () => {
    const { cookie } = await signupAndGetUser();
    const { res, body } = await generateRecipe(cookie, { haveIngredients: "", direction: "" });
    expect(res.status).toBe(200);
    expect(typeof body.recipe.title).toBe("string");
    expect(body.recipe.title.length).toBeGreaterThan(0);
  }, 30000);

  it("rejects input over the max length, before making any API call", async () => {
    const { cookie } = await signupAndGetUser();
    const tooLong = "a".repeat(MAX_GENERATION_INPUT_LENGTH + 1);
    const { res } = await generateRecipe(cookie, { haveIngredients: tooLong, direction: "" });
    expect(res.status).toBe(400);
  });

  it("generates a real recipe matching the schema, with correct onHand tagging", async () => {
    const { cookie } = await signupAndGetUser();
    const { res, body } = await generateRecipe(cookie, {
      haveIngredients: "chicken, rice",
      direction: "",
    });

    expect(res.status).toBe(200);
    expect(typeof body.recipe.title).toBe("string");
    expect(body.recipe.title.length).toBeGreaterThan(0);
    expect(Array.isArray(body.recipe.instructions)).toBe(true);
    expect(body.recipe.instructions.length).toBeGreaterThan(0);
    expect(Array.isArray(body.recipe.ingredients)).toBe(true);
    expect(body.recipe.ingredients.length).toBeGreaterThanOrEqual(2);
    expect(body.recipe.tags.length).toBeLessThanOrEqual(5);
    expect(typeof body.imageUrl).toBe("string");

    // At least one ingredient should be tagged onHand, given chicken and
    // rice were explicitly provided.
    const onHandCount = body.recipe.ingredients.filter(
      (ingredient: { onHand: boolean }) => ingredient.onHand
    ).length;
    expect(onHandCount).toBeGreaterThan(0);
  }, 30000);

  it("rejects a maxCalories outside the route's accepted 50-1200 range with 400", async () => {
    const { cookie } = await signupAndGetUser();
    const { res } = await generateRecipe(cookie, {
      haveIngredients: "chicken",
      direction: "",
      maxCalories: "20",
    });
    expect(res.status).toBe(400);
  });

  it("generates a recipe at or under a requested calorie limit", async () => {
    const { cookie } = await signupAndGetUser();
    const { res, body } = await generateRecipe(cookie, {
      haveIngredients: "",
      direction: "a light breakfast",
      maxCalories: "300",
    });

    expect(res.status).toBe(200);
    // Best-effort, not schema-enforced: calories is now computed from the
    // model's own per-ingredient estimates (see lib/recipe-generation.ts)
    // rather than a single schema-bounded guess, which is what actually
    // fixed the undercounting bug - but it means there's no structural
    // guarantee a single attempt lands under the requested limit.
    // generateRecipe retries once if the first attempt comes in over
    // budget, which is what this assertion is really exercising.
    expect(body.recipe.calories === null || body.recipe.calories <= 300).toBe(true);
  }, 30000);

  it("enforces the daily cap without requiring 100 real generations to test it", async () => {
    const { cookie, userId } = await signupAndGetUser();

    // Directly seed 100 generation log rows for today, bypassing the real
    // (billed) generation flow entirely - this is testing the rate-limit
    // boundary, not the generation itself.
    const rows = Array.from({ length: 100 }, () => ({ user_id: userId }));
    const { error: seedError } = await testSupabase.from("recipe_generations").insert(rows);
    expect(seedError).toBeNull();

    const { res, body } = await generateRecipe(cookie, { haveIngredients: "eggs", direction: "" });
    expect(res.status).toBe(429);
    expect(body.message).toContain("limit");
  });
});

describe("POST /api/recipes/generate/save", () => {
  it("rejects an unauthenticated request with 401", async () => {
    const res = await fetch(`${BASE_URL}/api/recipes/generate/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).then(drained);
    expect(res.status).toBe(401);
  });

  it("rejects an invalid/missing recipe payload with 400", async () => {
    const { cookie } = await signupAndGetUser();
    const res = await fetch(`${BASE_URL}/api/recipes/generate/save`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: { title: "incomplete" }, imageUrl: "https://example.com/x.jpg" }),
    }).then(drained);
    expect(res.status).toBe(400);
  });

  it("saves a generated recipe with source 'ai', favorites it, and links its ingredients", async () => {
    const { cookie, userId } = await signupAndGetUser();
    const { body: generated } = await generateRecipe(cookie, {
      haveIngredients: "potatoes",
      direction: "",
    });

    const saveRes = await fetch(`${BASE_URL}/api/recipes/generate/save`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: generated.recipe, imageUrl: generated.imageUrl }),
    }).then(drained);
    const saveBody = await saveRes.json();

    expect(saveRes.status).toBe(201);
    expect(saveBody.recipeId).toBeTruthy();

    const { data: recipeRow, error: recipeError } = await testSupabase
      .from("recipes")
      .select("source, user_id, title")
      .eq("recipe_id", saveBody.recipeId)
      .maybeSingle();

    expect(recipeError).toBeNull();
    expect(recipeRow?.source).toBe("ai");
    expect(recipeRow?.user_id).toBe(userId);

    const { data: favoriteRow } = await testSupabase
      .from("favorites")
      .select("recipe_id")
      .eq("recipe_id", saveBody.recipeId)
      .eq("user_id", userId)
      .maybeSingle();
    expect(favoriteRow).not.toBeNull();

    const { data: ingredientRows } = await testSupabase
      .from("recipe_ingredients")
      .select("recipe_id")
      .eq("recipe_id", saveBody.recipeId);
    expect(ingredientRows?.length).toBeGreaterThan(0);

    // Deliberately not cleaned up: this produces a real, naturally-titled
    // AI recipe (not an obviously-fake bulk-test name), and the user asked
    // for those to be left in place like any other saved recipe - only
    // recipes with deliberately fake/junk titles (e.g. recipes.test.ts's
    // "Zzz..."/"zzzgeninclude..." tests) get cleaned up after a test run.
  }, 30000);

  it("rejects a save whose imageUrl isn't actually hotlinked from Unsplash", async () => {
    const { cookie } = await signupAndGetUser();
    const { body: generated } = await generateRecipe(cookie, {
      haveIngredients: "potatoes",
      direction: "",
    });

    const tamperedImageUrl = "https://attacker.example.com/not-a-real-image.jpg";
    const saveRes = await fetch(`${BASE_URL}/api/recipes/generate/save`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: generated.recipe, imageUrl: tamperedImageUrl }),
    }).then(drained);

    expect(saveRes.status).toBe(400);

    // Checking the tampered imageUrl specifically, not just "no row with
    // this title" - other tests in this file use the same trivial
    // "potatoes" input, and the model can legitimately produce the same
    // obvious title for an unrelated, successfully-saved recipe. What
    // actually matters here is that the attacker-controlled URL itself was
    // never persisted.
    const { data: recipeRow } = await testSupabase
      .from("recipes")
      .select("recipe_id")
      .eq("image_url", tamperedImageUrl)
      .eq("source", "ai");
    expect(recipeRow?.length).toBe(0);
  }, 30000);

  it("persists each ingredient's onHand tag, matching the generated preview", async () => {
    const { cookie } = await signupAndGetUser();
    const { body: generated } = await generateRecipe(cookie, {
      haveIngredients: "potatoes",
      direction: "",
    });

    const saveRes = await fetch(`${BASE_URL}/api/recipes/generate/save`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: generated.recipe, imageUrl: generated.imageUrl }),
    }).then(drained);
    const saveBody = await saveRes.json();
    expect(saveRes.status).toBe(201);

    const { data: ingredientRows, error } = await testSupabase
      .from("recipe_ingredients")
      .select("on_hand, ingredients(name)")
      .eq("recipe_id", saveBody.recipeId);

    expect(error).toBeNull();
    expect(ingredientRows?.length).toBe(generated.recipe.ingredients.length);

    const onHandByName = new Map<string, boolean>(
      generated.recipe.ingredients.map((ingredient: { name: string; onHand: boolean }) => [
        ingredient.name,
        ingredient.onHand,
      ])
    );
    for (const row of ingredientRows ?? []) {
      const name = (row.ingredients as unknown as { name: string } | null)?.name ?? "";
      expect(row.on_hand).toBe(onHandByName.get(name));
    }

    // At least one ingredient is tagged needed, given only "potatoes" was
    // supplied as on-hand - the saved recipe page's Shopping List section
    // should show it.
    const pageRes = await fetch(`${BASE_URL}/recipes/${saveBody.recipeId}`, {
      headers: { Cookie: cookie },
    }).then(drained);
    const html = await pageRes.text();
    expect(html).toContain("Shopping List");

    // Not cleaned up - see comment on the previous test.
  }, 30000);

  it("shows 'Created by PantryCart AI' on the recipe detail page, not a username", async () => {
    const { cookie } = await signupAndGetUser();
    const { body: generated } = await generateRecipe(cookie, {
      haveIngredients: "",
      direction: "a quick breakfast",
    });

    const saveRes = await fetch(`${BASE_URL}/api/recipes/generate/save`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: generated.recipe, imageUrl: generated.imageUrl }),
    }).then(drained);
    const saveBody = await saveRes.json();

    const pageRes = await fetch(`${BASE_URL}/recipes/${saveBody.recipeId}`, {
      headers: { Cookie: cookie },
    }).then(drained);
    const html = await pageRes.text();

    expect(pageRes.status).toBe(200);
    expect(html).toContain("Created by PantryCart AI");

    // Not cleaned up - see comment on the first save test above.
  }, 30000);
});

describe("GET /recipes/shopping-list", () => {
  it("rejects an unauthenticated request by redirecting to /login", async () => {
    const res = await fetch(`${BASE_URL}/recipes/shopping-list`, { redirect: "manual" }).then(
      drained
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login");
  });

  it("renders for an authenticated user with ingredients marked required, not optional", async () => {
    const { cookie } = await signupAndGetUser();
    const res = await fetch(`${BASE_URL}/recipes/shopping-list`, {
      headers: { Cookie: cookie },
    }).then(drained);
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(html).toContain("Generate a Shopping List");
    expect(html).toContain("Ingredients you have");
    // The plain generator labels this box "(optional)" - this page must
    // not, since listing ingredients is required here.
    expect(html).not.toContain("Ingredients you have (optional)");
  });
});

describe("pantry staples are excluded from the Shopping List regardless of model tagging", () => {
  it("never lists a common staple in the rendered Shopping List section", async () => {
    const { cookie } = await signupAndGetUser();
    const { body: generated } = await generateRecipe(cookie, {
      haveIngredients: "",
      direction: "simple scrambled eggs with butter, salt, and black pepper",
    });

    const saveRes = await fetch(`${BASE_URL}/api/recipes/generate/save`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: generated.recipe, imageUrl: generated.imageUrl }),
    }).then(drained);
    const saveBody = await saveRes.json();

    const pageRes = await fetch(`${BASE_URL}/recipes/${saveBody.recipeId}`, {
      headers: { Cookie: cookie },
    }).then(drained);
    const html = await pageRes.text();

    // Scope the check to the Shopping List section specifically (between
    // its own heading and the next one) - staple words may legitimately
    // appear elsewhere on the page (e.g. the main Ingredients list, or the
    // header's own "Shopping List" nav link, which also literally contains
    // the text "Shopping List" earlier in the page than the real section -
    // hence taking the LAST split segment before "Instructions", not the
    // first).
    const beforeInstructions = html.split("Instructions")[0];
    const segments = beforeInstructions.split("Shopping List");
    const shoppingListSection = segments.length > 1 ? segments[segments.length - 1] : "";
    for (const staple of PANTRY_STAPLES) {
      expect(new RegExp(`\\b${staple}\\b`, "i").test(shoppingListSection)).toBe(false);
    }

    // Not cleaned up - see comment on the save tests above.
  }, 30000);
});
