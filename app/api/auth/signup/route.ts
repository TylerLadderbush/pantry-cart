import { NextRequest, NextResponse } from "next/server";
import { SignupSchema } from "@/lib/auth/definitions";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { checkAndLogRateLimitAttempt } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";

const SIGNUP_LIMIT = 5;
const SIGNUP_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const { allowed } = await checkAndLogRateLimitAttempt(
    "signup",
    ip,
    SIGNUP_LIMIT,
    SIGNUP_WINDOW_MS
  );
  if (!allowed) {
    return NextResponse.json(
      { message: "Too many signup attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);

  const validatedFields = SignupSchema.safeParse(body);
  if (!validatedFields.success) {
    return NextResponse.json(
      { errors: validatedFields.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { username, email, password } = validatedFields.data;
  const passwordHash = await hashPassword(password);

  const { data: user, error } = await supabaseAdmin
    .from("users")
    .insert({ username, display_name: username, email, password_hash: passwordHash })
    .select("id, username, display_name, email, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      if (error.message.includes("users_username_key")) {
        return NextResponse.json(
          { errors: { username: ["This username is already taken."] } },
          { status: 409 }
        );
      }
      // Deliberately generic, unlike the username case above - confirming
      // "this email is already taken" tells anyone who tries a given
      // address that it has a PantryCart account, which is exactly the
      // kind of enumeration a vague message is meant to prevent.
      return NextResponse.json(
        { errors: { email: ["Unable to create an account with the information provided."] } },
        { status: 409 }
      );
    }

    console.error("Signup insert failed:", error);
    return NextResponse.json(
      { message: "An error occurred while creating your account." },
      { status: 500 }
    );
  }

  await createSession(user.id);

  return NextResponse.json({ user }, { status: 201 });
}
