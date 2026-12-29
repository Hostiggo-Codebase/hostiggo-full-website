import { NextRequest, NextResponse } from "next/server";
import { optionalUserId } from "@/lib/auth-server";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { fetchRecommendations } from "@/lib/services/recommendations";

export const dynamic = "force-dynamic";

/**
 * GET /api/recommendations            homes for the signed-in guest
 * GET /api/recommendations?similarTo= homes like this listing
 *
 * An empty list means "nothing to show" (including when the service is down).
 */
export async function GET(req: NextRequest) {
  const limited = await rateLimit(`recommendations:${clientIp(req)}`, 60, 60_000);
  if (limited) return limited;

  const similarTo = req.nextUrl.searchParams.get("similarTo");
  if (similarTo !== null && !/^[1-9]\d{0,8}$/.test(similarTo)) {
    return NextResponse.json({ error: "similarTo must be a listing id" }, { status: 400 });
  }

  const userId = await optionalUserId(req);
  const result = await fetchRecommendations(
    similarTo ? `/similar/${Number(similarTo)}` : "/recommendations",
    { userId, limit: 8 },
  );
  return NextResponse.json({
    data: { listings: result?.data ?? [], personalized: result?.personalized ?? false },
  });
}
