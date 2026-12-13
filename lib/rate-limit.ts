import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type RateLimitKind =
  | "login"
  | "signup"
  | "password_change"
  | "comment"
  | "favorite"
  | "rating"
  | "report";

// Shared by comment/favorite/rating creation - bursty browsing sessions
// (rating, favoriting, and commenting on several recipes in one sitting)
// stay well under this, while a sustained spam attempt from one account
// doesn't. A rolling window rather than a flat daily cap, so a normal
// burst never gets penalized the way a tight daily total would.
export const CONTENT_ACTION_LIMIT = 200;
export const CONTENT_ACTION_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours

// Logs this attempt and reports whether the identifier was already at the
// limit *before* this attempt, over a rolling window ending now (not a
// fixed calendar boundary - contrast recipe_generations' own
// midnight-Eastern reset, a different shape for a different cap). A
// rejected attempt still gets logged - skipping that would let someone
// reset their own window just by trying again, defeating the point of a
// rate limit.
export async function checkAndLogRateLimitAttempt(
  kind: RateLimitKind,
  identifier: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean }> {
  const since = new Date(Date.now() - windowMs).toISOString();

  const { count, error: countError } = await supabaseAdmin
    .from("rate_limit_attempts")
    .select("attempt_id", { count: "exact", head: true })
    .eq("kind", kind)
    .eq("identifier", identifier)
    .gte("created_at", since);

  if (countError) {
    throw new Error(`Failed to check rate limit: ${countError.message}`);
  }

  const { error: insertError } = await supabaseAdmin
    .from("rate_limit_attempts")
    .insert({ kind, identifier });

  if (insertError) {
    throw new Error(`Failed to log rate limit attempt: ${insertError.message}`);
  }

  return { allowed: (count ?? 0) < limit };
}
