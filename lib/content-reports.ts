import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { RecipeNotFoundError } from "@/lib/favorites";

const MIN_REASON_LENGTH = 1;
const MAX_REASON_LENGTH = 500;

export function validateReportReason(reason: unknown): string | null {
  if (typeof reason !== "string") return null;
  const trimmed = reason.trim();
  if (trimmed.length < MIN_REASON_LENGTH || trimmed.length > MAX_REASON_LENGTH) return null;
  return trimmed;
}

// Foreign key violation - thrown when the target recipe/comment doesn't
// exist (bad id, or one that raced a delete), same convention as
// RecipeNotFoundError elsewhere in this app.
const FOREIGN_KEY_VIOLATION = "23503";

export async function reportRecipe(
  reporterUserId: string,
  recipeId: string,
  reason: string
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("content_reports")
    .insert({ reporter_user_id: reporterUserId, recipe_id: recipeId, reason });

  if (error) {
    if (error.code === FOREIGN_KEY_VIOLATION) {
      throw new RecipeNotFoundError();
    }
    throw new Error(`Failed to report recipe: ${error.message}`);
  }
}

export async function reportComment(
  reporterUserId: string,
  commentId: string,
  reason: string
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("content_reports")
    .insert({ reporter_user_id: reporterUserId, comment_id: commentId, reason });

  if (error) {
    if (error.code === FOREIGN_KEY_VIOLATION) {
      throw new RecipeNotFoundError();
    }
    throw new Error(`Failed to report comment: ${error.message}`);
  }
}

export type PendingReport = {
  reportId: string;
  reason: string;
  createdAt: string;
  reporterDisplayName: string;
  // Exactly one of these is set, matching the DB's own "exactly one
  // target" check constraint.
  target:
    | { type: "recipe"; recipeId: string; title: string }
    | {
        type: "comment";
        commentId: string;
        recipeId: string;
        recipeTitle: string;
        body: string;
        authorUserId: string;
        authorDisplayName: string;
        // So the admin UI can tell whether a "Suspend user" shortcut on
        // this report would be a no-op (already suspended) without a
        // separate lookup against the Users list.
        authorDeactivatedAt: string | null;
      };
};

// Newest first - admins work through this queue roughly in the order
// reports come in, not by content type.
export async function listPendingReports(): Promise<PendingReport[]> {
  const { data, error } = await supabaseAdmin
    .from("content_reports")
    .select(
      `report_id, reason, created_at, recipe_id, comment_id,
       users!content_reports_reporter_user_id_fkey(display_name),
       recipes(recipe_id, title),
       recipe_comments(comment_id, body, recipe_id, user_id, recipes(title), users!recipe_comments_user_id_fkey(display_name, deactivated_at))`
    )
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  const reports: PendingReport[] = [];
  for (const row of data) {
    const reporter = row.users as unknown as { display_name: string } | null;
    const reportId = row.report_id as string;
    const reason = row.reason as string;
    const createdAt = row.created_at as string;
    const reporterDisplayName = reporter?.display_name ?? "Unknown";

    if (row.recipe_id) {
      const recipe = row.recipes as unknown as { recipe_id: string; title: string } | null;
      if (!recipe) continue;
      reports.push({
        reportId,
        reason,
        createdAt,
        reporterDisplayName,
        target: { type: "recipe", recipeId: recipe.recipe_id, title: recipe.title },
      });
    } else if (row.comment_id) {
      const comment = row.recipe_comments as unknown as {
        comment_id: string;
        body: string;
        recipe_id: string;
        user_id: string;
        recipes: { title: string } | null;
        users: { display_name: string; deactivated_at: string | null } | null;
      } | null;
      if (!comment) continue;
      reports.push({
        reportId,
        reason,
        createdAt,
        reporterDisplayName,
        target: {
          type: "comment",
          commentId: comment.comment_id,
          recipeId: comment.recipe_id,
          recipeTitle: comment.recipes?.title ?? "Unknown recipe",
          body: comment.body,
          authorUserId: comment.user_id,
          authorDisplayName: comment.users?.display_name ?? "Unknown",
          authorDeactivatedAt: comment.users?.deactivated_at ?? null,
        },
      });
    }
  }
  return reports;
}

export class ReportNotFoundError extends Error {
  constructor() {
    super("Report not found.");
  }
}

// The combined "hide" action (see REQUIREMENTS.md's Admin Functionality
// design notes): hides the reported content, resolves the report being
// reviewed, AND auto-resolves every other pending report on that same
// target - a popular piece of bad content reported many times shouldn't
// leave a pile of stale pending reports once it's already been dealt with.
export async function hideReportedContent(adminId: string, reportId: string): Promise<void> {
  const { data: report, error: reportError } = await supabaseAdmin
    .from("content_reports")
    .select("recipe_id, comment_id")
    .eq("report_id", reportId)
    .maybeSingle();

  if (reportError || !report) {
    throw new ReportNotFoundError();
  }

  const now = new Date().toISOString();

  if (report.recipe_id) {
    const recipeId = report.recipe_id as string;
    await supabaseAdmin.from("recipes").update({ hidden_at: now }).eq("recipe_id", recipeId);
    await supabaseAdmin
      .from("content_reports")
      .update({ status: "resolved", resolved_by: adminId, resolved_at: now })
      .eq("recipe_id", recipeId)
      .eq("status", "pending");
    await supabaseAdmin
      .from("admin_actions")
      .insert({ admin_id: adminId, action: "hide_recipe", recipe_id: recipeId, report_id: reportId });
    return;
  }

  if (report.comment_id) {
    const commentId = report.comment_id as string;
    await supabaseAdmin.from("recipe_comments").update({ hidden_at: now }).eq("comment_id", commentId);
    await supabaseAdmin
      .from("content_reports")
      .update({ status: "resolved", resolved_by: adminId, resolved_at: now })
      .eq("comment_id", commentId)
      .eq("status", "pending");
    await supabaseAdmin
      .from("admin_actions")
      .insert({ admin_id: adminId, action: "hide_comment", comment_id: commentId, report_id: reportId });
    return;
  }

  throw new ReportNotFoundError();
}

// The undo path soft-delete was chosen for - independent of any report,
// an admin can reverse a hide action directly.
export async function unhideRecipe(adminId: string, recipeId: string): Promise<void> {
  await supabaseAdmin.from("recipes").update({ hidden_at: null }).eq("recipe_id", recipeId);
  await supabaseAdmin
    .from("admin_actions")
    .insert({ admin_id: adminId, action: "unhide_recipe", recipe_id: recipeId });
}

export async function unhideComment(adminId: string, commentId: string): Promise<void> {
  await supabaseAdmin.from("recipe_comments").update({ hidden_at: null }).eq("comment_id", commentId);
  await supabaseAdmin
    .from("admin_actions")
    .insert({ admin_id: adminId, action: "unhide_comment", comment_id: commentId });
}

// Narrow and separate from hiding (see design notes) - closes only the one
// report being reviewed, never touches the content or any other report on
// the same target, since one meritless report says nothing about whether
// other reporters had a valid concern.
export async function dismissReport(adminId: string, reportId: string): Promise<void> {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("content_reports")
    .update({ status: "dismissed", resolved_by: adminId, resolved_at: now })
    .eq("report_id", reportId)
    .eq("status", "pending")
    .select("report_id")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to dismiss report: ${error.message}`);
  }
  if (!data) {
    throw new ReportNotFoundError();
  }

  await supabaseAdmin
    .from("admin_actions")
    .insert({ admin_id: adminId, action: "dismiss_report", report_id: reportId });
}
