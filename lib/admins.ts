import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

// Admin status is a row existing in this table, never a flag on users (see
// REQUIREMENTS.md 3.4.4) - no application code path ever writes to
// public.admins, so the only way to grant it is direct database access.
export async function isAdmin(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  return data !== null;
}

// Deactivating a user (3.4.1) cascades to hide all their content and ends
// their active sessions immediately - a broader action than hiding a
// single recipe/comment, done at the application level (not a database
// trigger), matching how every other piece of logic in this app works.
export async function deactivateUser(adminId: string, targetUserId: string): Promise<void> {
  const now = new Date().toISOString();

  await supabaseAdmin
    .from("recipes")
    .update({ hidden_at: now })
    .eq("user_id", targetUserId)
    .is("hidden_at", null);
  await supabaseAdmin
    .from("recipe_comments")
    .update({ hidden_at: now })
    .eq("user_id", targetUserId)
    .is("hidden_at", null);

  await supabaseAdmin.from("users").update({ deactivated_at: now }).eq("id", targetUserId);

  // Logged out immediately, same mechanism as the password-change fix.
  await supabaseAdmin.from("sessions").delete().eq("user_id", targetUserId);

  await supabaseAdmin
    .from("admin_actions")
    .insert({ admin_id: adminId, action: "deactivate_user", target_user_id: targetUserId });
}

export type AdminUserRow = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  deactivatedAt: string | null;
  createdAt: string;
};

// Newest first - the admin page's user-management list. No pagination yet
// (fine at this project's scale); add it if this ever needs to scale past
// a page an admin can reasonably scroll.
export async function listUsers(): Promise<AdminUserRow[]> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("id, username, display_name, email, deactivated_at, created_at")
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    email: row.email,
    deactivatedAt: row.deactivated_at,
    createdAt: row.created_at,
  }));
}

// Only unlocks the account - deliberately does not cascade to un-hide their
// content, which stays a separate, narrower action (unhide_recipe/
// unhide_comment) an admin takes explicitly per piece of content, since
// not every hidden item necessarily needs to come back just because the
// account itself is being reinstated.
export async function reactivateUser(adminId: string, targetUserId: string): Promise<void> {
  await supabaseAdmin.from("users").update({ deactivated_at: null }).eq("id", targetUserId);

  await supabaseAdmin
    .from("admin_actions")
    .insert({ admin_id: adminId, action: "reactivate_user", target_user_id: targetUserId });
}
