import { NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { reportRecipe, validateReportReason } from "@/lib/content-reports";
import { RecipeNotFoundError } from "@/lib/favorites";
import { isUuid } from "@/lib/uuid";
import { checkAndLogRateLimitAttempt } from "@/lib/rate-limit";

const REPORT_LIMIT = 50;
const REPORT_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours - same window as comments/favorites/ratings

export async function POST(
  request: Request,
  { params }: { params: Promise<{ recipeId: string }> }
) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ message: "Not authenticated." }, { status: 401 });
  }

  const { recipeId } = await params;
  if (!isUuid(recipeId)) {
    return NextResponse.json({ message: "Invalid recipe id." }, { status: 400 });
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
    await reportRecipe(session.userId, recipeId, reason);
    return NextResponse.json({ message: "Report submitted." }, { status: 201 });
  } catch (error) {
    if (error instanceof RecipeNotFoundError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    console.error("Failed to report recipe:", error);
    return NextResponse.json({ message: "Could not submit the report." }, { status: 500 });
  }
}
