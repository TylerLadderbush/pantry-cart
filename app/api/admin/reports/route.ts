import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/admins";
import { listPendingReports } from "@/lib/content-reports";

export async function GET() {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }
  if (!(await isAdmin(session.userId))) {
    return NextResponse.json({ message: "Not found." }, { status: 404 });
  }

  const reports = await listPendingReports();
  return NextResponse.json({ reports });
}
