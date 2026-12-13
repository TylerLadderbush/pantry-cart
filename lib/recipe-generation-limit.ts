import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export const DAILY_GENERATION_LIMIT = 100;

// "Midnight Eastern" means the IANA timezone America/New_York, not a fixed
// UTC-5 offset - that way the boundary correctly follows EST/EDT across
// daylight saving changes instead of drifting an hour twice a year.
function startOfTodayEastern(): Date {
  const easternDateString = new Date().toLocaleDateString("en-US", {
    timeZone: "America/New_York",
  });
  // toLocaleDateString with en-US gives "M/D/YYYY" - new Date() parses that
  // as local midnight in the *server's* timezone, which isn't what we
  // want, so it's reconstructed explicitly as a UTC instant representing
  // that calendar date, then re-interpreted as Eastern midnight below.
  const [month, day, year] = easternDateString.split("/").map(Number);
  // A date string with an explicit -05:00/-04:00 offset would need to know
  // which one applies; simplest reliable approach is to ask the
  // Intl API directly what Eastern midnight on this date is in UTC.
  const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  const offsetMinutes = getEasternOffsetMinutes(utcGuess);
  return new Date(utcGuess.getTime() - offsetMinutes * 60 * 1000);
}

function getEasternOffsetMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    timeZoneName: "shortOffset",
  }).formatToParts(date);
  const offsetPart = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT-5";
  const match = offsetPart.match(/GMT([+-]\d+)/);
  const hours = match ? Number(match[1]) : -5;
  return hours * 60;
}

// Logs this attempt (success or failure both cost real OpenAI tokens, so
// both count) and reports whether the user was already at today's cap
// *before* this attempt. Checking first, then logging, means a rejected
// attempt (already at the cap) never adds its own row.
export async function checkAndLogGenerationAttempt(
  userId: string
): Promise<{ allowed: boolean; count: number }> {
  const since = startOfTodayEastern().toISOString();

  const { count, error: countError } = await supabaseAdmin
    .from("recipe_generations")
    .select("generation_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);

  if (countError) {
    throw new Error(`Failed to check generation limit: ${countError.message}`);
  }

  const currentCount = count ?? 0;
  if (currentCount >= DAILY_GENERATION_LIMIT) {
    return { allowed: false, count: currentCount };
  }

  const { error: insertError } = await supabaseAdmin
    .from("recipe_generations")
    .insert({ user_id: userId });

  if (insertError) {
    throw new Error(`Failed to log generation attempt: ${insertError.message}`);
  }

  return { allowed: true, count: currentCount + 1 };
}
