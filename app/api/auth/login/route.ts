import { NextRequest, NextResponse } from "next/server";
import { LoginSchema } from "@/lib/auth/definitions";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { checkAndLogRateLimitAttempt } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const { allowed } = await checkAndLogRateLimitAttempt("login", ip, LOGIN_LIMIT, LOGIN_WINDOW_MS);
  if (!allowed) {
    return NextResponse.json(
      { message: "Too many login attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);

  const validatedFields = LoginSchema.safeParse(body);
  if (!validatedFields.success) {
    return NextResponse.json(
      { errors: validatedFields.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { email, password } = validatedFields.data;

  const { data: user, error } = await supabaseAdmin
    .from("users")
    .select("id, username, display_name, email, password_hash, deactivated_at, created_at")
    .eq("email", email)
    .maybeSingle();

  if (error || !user) {
    return NextResponse.json({ message: INVALID_CREDENTIALS_MESSAGE }, { status: 401 });
  }

  const passwordMatches = await verifyPassword(password, user.password_hash);
  if (!passwordMatches) {
    return NextResponse.json({ message: INVALID_CREDENTIALS_MESSAGE }, { status: 401 });
  }

  // Checked only after the password is confirmed correct - telling someone
  // who doesn't already know the right password that this account exists
  // and is deactivated would be its own small enumeration leak. Someone
  // who already knows the password learns nothing they couldn't otherwise
  // get anyway.
  if (user.deactivated_at) {
    return NextResponse.json(
      { message: "This account has been deactivated." },
      { status: 403 }
    );
  }

  await createSession(user.id);

  return NextResponse.json({
    user: {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      email: user.email,
      created_at: user.created_at,
    },
  });
}
