/**
 * Covers reporting (POST /api/recipes/[recipeId]/report,
 * POST /api/recipes/[recipeId]/comments/[commentId]/report) and the admin
 * moderation routes under /api/admin. Requires `npm run dev` running (see
 * auth.test.ts) AND a real SPOONACULAR_API_KEY in .env.local.
 *
 * Admin status can only ever be granted via direct database access (see
 * REQUIREMENTS.md 3.4.4) - these tests grant it directly through
 * testSupabase, exactly the workflow a real admin grant would use, and
 * always revoke it again afterward.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { beforeAll, describe, expect, it } from "vitest";
import { testSupabase } from "../supabase-test-client";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const VALID_PASSWORD = "Sup3r$ecurePass!";
const NIL_UUID = "00000000-0000-0000-0000-000000000000";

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
    headers: { "Content-Type": "application/json", "X-Forwarded-For": unique() },
    body: JSON.stringify({ username: `user_${unique()}`, email, password: VALID_PASSWORD }),
  }).then(drained);
  const body = await res.json();
  return { cookie: sessionCookieFrom(res) ?? "", userId: body.user.id as string };
}

async function makeAdmin(userId: string): Promise<void> {
  const { error } = await testSupabase.from("admins").insert({ user_id: userId });
  expect(error).toBeNull();
}

async function revokeAdmin(userId: string): Promise<void> {
  await testSupabase.from("admins").delete().eq("user_id", userId);
}

async function getRealRecipeId(cookie: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/recipes/search?query=soup`, {
    headers: { Cookie: cookie },
  }).then(drained);
  const body = await res.json();
  const withId = body.recipes.find((recipe: { recipeId: string | null }) => recipe.recipeId);
  if (!withId) {
    throw new Error("No cached recipe with a recipeId available in this test run.");
  }
  return withId.recipeId as string;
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

describe("POST /api/recipes/[recipeId]/report", () => {
  it("rejects an unauthenticated request with 401", async () => {
    const res = await fetch(`${BASE_URL}/api/recipes/${NIL_UUID}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "spam" }),
    }).then(drained);
    expect(res.status).toBe(401);
  });

  it("rejects a malformed recipe id with 400", async () => {
    const { cookie } = await signupAndGetUser();
    const res = await fetch(`${BASE_URL}/api/recipes/not-a-uuid/report`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "spam" }),
    }).then(drained);
    expect(res.status).toBe(400);
  });

  it("rejects an empty reason with 400", async () => {
    const { cookie } = await signupAndGetUser();
    const recipeId = await getRealRecipeId(cookie);
    const res = await fetch(`${BASE_URL}/api/recipes/${recipeId}/report`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "   " }),
    }).then(drained);
    expect(res.status).toBe(400);
  });

  it("submits a report, persisted as pending", async () => {
    const { cookie, userId } = await signupAndGetUser();
    const recipeId = await getRealRecipeId(cookie);

    const res = await fetch(`${BASE_URL}/api/recipes/${recipeId}/report`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "This looks like spam" }),
    }).then(drained);
    expect(res.status).toBe(201);

    const { data } = await testSupabase
      .from("content_reports")
      .select("status, reporter_user_id")
      .eq("recipe_id", recipeId)
      .eq("reporter_user_id", userId)
      .maybeSingle();

    expect(data?.status).toBe("pending");

    await testSupabase.from("content_reports").delete().eq("recipe_id", recipeId).eq("reporter_user_id", userId);
  });
});

describe("admin route gating", () => {
  it("rejects an unauthenticated request to the reports queue with 401", async () => {
    const res = await fetch(`${BASE_URL}/api/admin/reports`).then(drained);
    expect(res.status).toBe(401);
  });

  it("hides the existence of admin tooling from a non-admin with 404", async () => {
    const { cookie } = await signupAndGetUser();
    const res = await fetch(`${BASE_URL}/api/admin/reports`, { headers: { Cookie: cookie } }).then(
      drained
    );
    expect(res.status).toBe(404);
  });

  it("lets a real admin through", async () => {
    const { cookie, userId } = await signupAndGetUser();
    await makeAdmin(userId);

    const res = await fetch(`${BASE_URL}/api/admin/reports`, { headers: { Cookie: cookie } }).then(
      drained
    );
    expect(res.status).toBe(200);

    await revokeAdmin(userId);
  });
});

describe("a comment report", () => {
  it("includes the original poster's display name and account status, not just the reporter", async () => {
    const commenter = await signupAndGetUser();
    const reporter = await signupAndGetUser();
    const admin = await signupAndGetUser();
    await makeAdmin(admin.userId);

    const recipeId = await getRealRecipeId(commenter.cookie);
    const commentRes = await fetch(`${BASE_URL}/api/recipes/${recipeId}/comments`, {
      method: "POST",
      headers: { Cookie: commenter.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ body: "a comment worth reporting" }),
    }).then(drained);
    const commentId = (await commentRes.json()).comment.commentId as string;

    await fetch(`${BASE_URL}/api/recipes/${recipeId}/comments/${commentId}/report`, {
      method: "POST",
      headers: { Cookie: reporter.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "spam" }),
    }).then(drained);

    const res = await fetch(`${BASE_URL}/api/admin/reports`, {
      headers: { Cookie: admin.cookie },
    }).then(drained);
    const body = await res.json();
    const report = body.reports.find(
      (r: { target: { commentId?: string } }) => r.target.commentId === commentId
    );

    const { data: commenterRow } = await testSupabase
      .from("users")
      .select("display_name")
      .eq("id", commenter.userId)
      .single();

    expect(report).toBeDefined();
    expect(report.target.authorUserId).toBe(commenter.userId);
    expect(report.target.authorDisplayName).toBe(commenterRow?.display_name);
    expect(report.target.authorDeactivatedAt).toBeNull();

    await testSupabase.from("content_reports").delete().eq("comment_id", commentId);
    await testSupabase.from("recipe_comments").delete().eq("comment_id", commentId);
    await revokeAdmin(admin.userId);
  }, 30000);
});

describe("the combined hide action", () => {
  it("hides the recipe, resolves the report reviewed, and auto-resolves every other pending report on the same target", async () => {
    const reporterA = await signupAndGetUser();
    const reporterB = await signupAndGetUser();
    const admin = await signupAndGetUser();
    await makeAdmin(admin.userId);

    const recipeId = await getRealRecipeId(reporterA.cookie);

    await fetch(`${BASE_URL}/api/recipes/${recipeId}/report`, {
      method: "POST",
      headers: { Cookie: reporterA.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Reason A" }),
    }).then(drained);
    await fetch(`${BASE_URL}/api/recipes/${recipeId}/report`, {
      method: "POST",
      headers: { Cookie: reporterB.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Reason B" }),
    }).then(drained);

    const { data: reportsBefore } = await testSupabase
      .from("content_reports")
      .select("report_id")
      .eq("recipe_id", recipeId)
      .eq("status", "pending");
    expect(reportsBefore?.length).toBe(2);

    // Resolve via the SECOND report - the first should get auto-resolved
    // too, not just left pending.
    const { data: reportB } = await testSupabase
      .from("content_reports")
      .select("report_id")
      .eq("recipe_id", recipeId)
      .eq("reason", "Reason B")
      .single();

    const hideRes = await fetch(`${BASE_URL}/api/admin/reports/${reportB!.report_id}/hide`, {
      method: "POST",
      headers: { Cookie: admin.cookie },
    }).then(drained);
    expect(hideRes.status).toBe(200);

    const { data: recipeRow } = await testSupabase
      .from("recipes")
      .select("hidden_at")
      .eq("recipe_id", recipeId)
      .single();
    expect(recipeRow?.hidden_at).not.toBeNull();

    const { data: reportsAfter } = await testSupabase
      .from("content_reports")
      .select("status")
      .eq("recipe_id", recipeId);
    expect(reportsAfter?.every((r) => r.status === "resolved")).toBe(true);

    const { data: actionRow } = await testSupabase
      .from("admin_actions")
      .select("action, admin_id")
      .eq("recipe_id", recipeId)
      .eq("action", "hide_recipe")
      .maybeSingle();
    expect(actionRow?.admin_id).toBe(admin.userId);

    // Hidden recipes no longer show up in search.
    const searchRes = await fetch(`${BASE_URL}/api/recipes/search?query=soup`, {
      headers: { Cookie: reporterA.cookie },
    }).then(drained);
    const searchBody = await searchRes.json();
    expect(
      searchBody.recipes.some((r: { recipeId: string | null }) => r.recipeId === recipeId)
    ).toBe(false);

    // Clean up - unhide the recipe (real, naturally-cached Spoonacular
    // content, not test-artifact junk) and clear the test's admin grant.
    await testSupabase.from("recipes").update({ hidden_at: null }).eq("recipe_id", recipeId);
    await testSupabase.from("content_reports").delete().eq("recipe_id", recipeId);
    await testSupabase.from("admin_actions").delete().eq("recipe_id", recipeId);
    await revokeAdmin(admin.userId);
  }, 30000);
});

describe("dismiss", () => {
  it("closes only the one report reviewed, leaving other pending reports on the same target untouched", async () => {
    const reporterA = await signupAndGetUser();
    const reporterB = await signupAndGetUser();
    const admin = await signupAndGetUser();
    await makeAdmin(admin.userId);

    const recipeId = await getRealRecipeId(reporterA.cookie);

    await fetch(`${BASE_URL}/api/recipes/${recipeId}/report`, {
      method: "POST",
      headers: { Cookie: reporterA.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Reason A" }),
    }).then(drained);
    await fetch(`${BASE_URL}/api/recipes/${recipeId}/report`, {
      method: "POST",
      headers: { Cookie: reporterB.cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Reason B" }),
    }).then(drained);

    const { data: reportA } = await testSupabase
      .from("content_reports")
      .select("report_id")
      .eq("recipe_id", recipeId)
      .eq("reason", "Reason A")
      .single();

    const dismissRes = await fetch(`${BASE_URL}/api/admin/reports/${reportA!.report_id}/dismiss`, {
      method: "POST",
      headers: { Cookie: admin.cookie },
    }).then(drained);
    expect(dismissRes.status).toBe(200);

    const { data: reportRows } = await testSupabase
      .from("content_reports")
      .select("reason, status")
      .eq("recipe_id", recipeId);

    const dismissed = reportRows?.find((r) => r.reason === "Reason A");
    const stillPending = reportRows?.find((r) => r.reason === "Reason B");
    expect(dismissed?.status).toBe("dismissed");
    expect(stillPending?.status).toBe("pending");

    const { data: recipeRow } = await testSupabase
      .from("recipes")
      .select("hidden_at")
      .eq("recipe_id", recipeId)
      .single();
    expect(recipeRow?.hidden_at).toBeNull();

    await testSupabase.from("content_reports").delete().eq("recipe_id", recipeId);
    await revokeAdmin(admin.userId);
  }, 30000);
});

describe("deactivating a user", () => {
  it("hides their content, ends their sessions, and blocks future login - but reactivating only unlocks login, not the content", async () => {
    const target = await signupAndGetUser();
    const admin = await signupAndGetUser();
    await makeAdmin(admin.userId);

    const formData = new FormData();
    const title = `Zzz Admin Test Recipe ${unique()}`;
    formData.set("title", title);
    formData.set("summary", "A test recipe for admin deactivation.");
    formData.set("instructions", "Step one.");
    formData.set("readyInMinutes", "10");
    formData.set("ingredients", JSON.stringify([{ name: "salt", amount: "1 tsp" }]));
    const imageBytes = readFileSync(join(process.cwd(), "public", "default-avatar.webp"));
    formData.set("image", new File([imageBytes], "test.webp", { type: "image/webp" }));

    const createRes = await fetch(`${BASE_URL}/api/recipes`, {
      method: "POST",
      headers: { Cookie: target.cookie },
      body: formData,
    }).then(drained);
    const created = await createRes.json();
    expect(createRes.status).toBe(201);

    const deactivateRes = await fetch(`${BASE_URL}/api/admin/users/${target.userId}/deactivate`, {
      method: "POST",
      headers: { Cookie: admin.cookie },
    }).then(drained);
    expect(deactivateRes.status).toBe(200);

    const { data: recipeRow } = await testSupabase
      .from("recipes")
      .select("hidden_at")
      .eq("recipe_id", created.recipeId)
      .single();
    expect(recipeRow?.hidden_at).not.toBeNull();

    const { data: sessionRows } = await testSupabase
      .from("sessions")
      .select("id")
      .eq("user_id", target.userId);
    expect(sessionRows?.length).toBe(0);

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, { headers: { Cookie: target.cookie } }).then(
      drained
    );
    expect(meRes.status).toBe(401);

    const reactivateRes = await fetch(`${BASE_URL}/api/admin/users/${target.userId}/reactivate`, {
      method: "POST",
      headers: { Cookie: admin.cookie },
    }).then(drained);
    expect(reactivateRes.status).toBe(200);

    const { data: recipeRowAfter } = await testSupabase
      .from("recipes")
      .select("hidden_at")
      .eq("recipe_id", created.recipeId)
      .single();
    // Reactivating unlocks the account, but deliberately doesn't cascade
    // to un-hide content - that stays a separate, explicit action.
    expect(recipeRowAfter?.hidden_at).not.toBeNull();

    await testSupabase.from("recipes").delete().eq("recipe_id", created.recipeId);
    await revokeAdmin(admin.userId);
  }, 30000);

  it("an admin can't deactivate their own account", async () => {
    const admin = await signupAndGetUser();
    await makeAdmin(admin.userId);

    const res = await fetch(`${BASE_URL}/api/admin/users/${admin.userId}/deactivate`, {
      method: "POST",
      headers: { Cookie: admin.cookie },
    }).then(drained);
    expect(res.status).toBe(400);

    await revokeAdmin(admin.userId);
  });
});
