import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { reportComment, validateReportReason } from "@/lib/content-reports";
import { RecipeNotFoundError } from "@/lib/favorites";
import { isUuid } from "@/lib/uuid";
import { checkAndLogRateLimitAttempt } from "@/lib/rate-limit";

const REPORT_LIMIT = 50;
const REPORT_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours - same window as comments/favorites/ratings

export async function POST(
  request: Request,
  { params }: { params: Promise<{ recipeId: string; commentId: string }> }
) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  const { commentId } = await params;
  if (!isUuid(commentId)) {
    return NextResponse.json({ message: "Invalid comment id." }, { status: 400 });
  }

  const { allowed } = await checkAndLogRateLimitAttempt(
    "report",
    session.userId,
    REPORT_LIMIT,
    REPORT_WINDOW_MS
  );
  if (!allowed) {
    return NextResponse.json(
      { message: "Too many reports in a short time. Please try again later." },
      { status: 429 }
    );
  }

  const requestBody = await request.json().catch(() => null);
  const reason = validateReportReason(requestBody?.reason);
  if (reason === null) {
    return NextResponse.json(
      { message: "Reason must be between 1 and 500 characters." },
      { status: 400 }
    );
  }

  try {
    await reportComment(session.userId, commentId, reason);
    return NextResponse.json({ message: "Report submitted." }, { status: 201 });
  } catch (error) {
    if (error instanceof RecipeNotFoundError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    console.error("Failed to report comment:", error);
    return NextResponse.json({ message: "Could not submit the report." }, { status: 500 });
  }
}
