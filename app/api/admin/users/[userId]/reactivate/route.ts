import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { isAdmin, reactivateUser } from "@/lib/admins";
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

  try {
    await reactivateUser(session.userId, userId);
    return NextResponse.json({ message: "User reactivated." });
  } catch (error) {
    console.error("Failed to reactivate user:", error);
    return NextResponse.json({ message: "Could not reactivate this user." }, { status: 500 });
  }
}
