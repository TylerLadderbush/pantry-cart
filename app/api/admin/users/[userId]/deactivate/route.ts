import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { isAdmin, deactivateUser } from "@/lib/admins";
import { isUuid } from "@/lib/uuid";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }
  if (!(await isAdmin(session.userId))) {
    return NextResponse.json({ message: "Not found." }, { status: 404 });
  }

  const { userId } = await params;
  if (!isUuid(userId)) {
    return NextResponse.json({ message: "Invalid user id." }, { status: 400 });
  }

  // An admin deactivating their own account would immediately kill their
  // own session (deactivateUser deletes every session for the target) -
  // blocked outright rather than letting someone lock themselves out by
  // mistake.
  if (userId === session.userId) {
    return NextResponse.json(
      { message: "You can't deactivate your own account." },
      { status: 400 }
    );
  }

  try {
    await deactivateUser(session.userId, userId);
    return NextResponse.json({ message: "User deactivated." });
  } catch (error) {
    console.error("Failed to deactivate user:", error);
    return NextResponse.json({ message: "Could not deactivate this user." }, { status: 500 });
  }
}
