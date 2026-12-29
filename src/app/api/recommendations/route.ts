import { NextRequest, NextResponse } from "next/server";
import { optionalUserId } from "@/lib/auth-server";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { fetchRecommendations } from "@/lib/services/recommendations";

export const dynamic = "force-dynamic";

/** GET /api/recommendations?similarTo=<listing id>: homes like this one, or [] when unavailable. */
export async function GET(req: NextRequest) {
  const limited = await rateLimit(`recommendations:${clientIp(req)}`, 60, 60_000);
  if (limited) return limited;

  const similarTo = req.nextUrl.searchParams.get("similarTo");
  if (!similarTo || !/^[1-9]\d{0,8}$/.test(similarTo)) {
    return NextResponse.json({ error: "similarTo must be a listing id" }, { status: 400 });
  }

  const result = await fetchRecommendations<{ data: any[] }>(`/similar/${Number(similarTo)}`, {
    user_id: await optionalUserId(req),
    limit: 8,
  });
  return NextResponse.json({ data: result?.data ?? [] });
}
