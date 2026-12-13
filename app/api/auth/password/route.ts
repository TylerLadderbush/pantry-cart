import { NextRequest, NextResponse } from "next/server";
import { ChangePasswordSchema } from "@/lib/auth/definitions";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { verifySession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { checkAndLogRateLimitAttempt } from "@/lib/rate-limit";

const PASSWORD_CHANGE_LIMIT = 5;
const PASSWORD_CHANGE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export async function PATCH(request: NextRequest) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  // Keyed by user_id, not IP - this endpoint is already authenticated, and
  // the actual risk here is someone with a stolen session but not the
  // password brute-forcing currentPassword, not a pre-auth flood.
  const { allowed } = await checkAndLogRateLimitAttempt(
    "password_change",
    session.userId,
    PASSWORD_CHANGE_LIMIT,
    PASSWORD_CHANGE_WINDOW_MS
  );
  if (!allowed) {
    return NextResponse.json(
      { message: "Too many attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);

  const validatedFields = ChangePasswordSchema.safeParse(body);
  if (!validatedFields.success) {
    return NextResponse.json(
      { errors: validatedFields.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { currentPassword, newPassword } = validatedFields.data;

  const { data: user, error } = await supabaseAdmin
    .from("users")
    .select("password_hash")
    .eq("id", session.userId)
    .maybeSingle();

  if (error || !user) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  const currentPasswordMatches = await verifyPassword(currentPassword, user.password_hash);
  if (!currentPasswordMatches) {
    return NextResponse.json(
      { errors: { currentPassword: ["Current password is incorrect."] } },
      { status: 400 }
    );
  }

  const newPasswordHash = await hashPassword(newPassword);

  const { error: updateError } = await supabaseAdmin
    .from("users")
    .update({ password_hash: newPasswordHash })
    .eq("id", session.userId);

  if (updateError) {
    console.error("Password update failed:", updateError);
    return NextResponse.json(
      { message: "An error occurred while changing your password." },
      { status: 500 }
    );
  }

  // Kills every other active session for this account - if the password
  // was compromised and someone else already has a session open, this is
  // the point that actually locks them out, rather than leaving that
  // session valid for up to its full remaining 24-hour lifetime. The
  // session making this request is deliberately excluded, so the person
  // changing their own password isn't logged out of their own tab.
  const { error: sessionError } = await supabaseAdmin
    .from("sessions")
    .delete()
    .eq("user_id", session.userId)
    .neq("id", session.sessionId);

  if (sessionError) {
    console.error("Failed to revoke other sessions after password change:", sessionError);
  }

  return NextResponse.json({ success: true });
}
