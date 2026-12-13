import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/admins";
import { hideReportedContent, ReportNotFoundError } from "@/lib/content-reports";
import { isUuid } from "@/lib/uuid";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ reportId: string }> }
) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }
  if (!(await isAdmin(session.userId))) {
    return NextResponse.json({ message: "Not found." }, { status: 404 });
  }

  const { reportId } = await params;
  if (!isUuid(reportId)) {
    return NextResponse.json({ message: "Invalid report id." }, { status: 400 });
  }

  try {
    await hideReportedContent(session.userId, reportId);
    return NextResponse.json({ message: "Content hidden." });
  } catch (error) {
    if (error instanceof ReportNotFoundError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    console.error("Failed to hide reported content:", error);
    return NextResponse.json({ message: "Could not hide this content." }, { status: 500 });
  }
}
