import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { optionalUserId } from "@/lib/auth-server";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { fetchRecommendations } from "@/lib/services/recommendations";

export const dynamic = "force-dynamic";

const coordinate = (value: string | null, max: number) => {
  const n = value === null || value === "" ? NaN : Number(value);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
};

/**
 * GET /api/home-feed?lat=&lng=: the home page's recommendation rows, a new mix
 * each time. Past its refresh limit the service repeats the visitor's last mix.
 */
export async function GET(req: NextRequest) {
  const ip = clientIp(req);
  const limited = await rateLimit(`home-feed:${ip}`, 60, 60_000);
  if (limited) return limited;

  const lat = coordinate(req.nextUrl.searchParams.get("lat"), 90);
  const lng = coordinate(req.nextUrl.searchParams.get("lng"), 180);
  const near = lat !== null && lng !== null ? { lat, lng } : {};

  const result = await fetchRecommendations<{ rows: any[] }>(
    "/home",
    { user_id: await optionalUserId(req), ...near },
    createHash("sha256").update(ip).digest("hex").slice(0, 32),
  );
  if (!result) return NextResponse.json({ error: "Recommendations are unavailable" }, { status: 503 });
  return NextResponse.json({ data: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
}
