import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { isAdmin, listUsers } from "@/lib/admins";

export async function GET() {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }
  if (!(await isAdmin(session.userId))) {
    return NextResponse.json({ message: "Not found." }, { status: 404 });
  }

  const users = await listUsers();
  return NextResponse.json({ users });
}
