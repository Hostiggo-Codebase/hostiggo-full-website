import "server-only";

// Client for the recommendation service (Hostiggo-Codebase/recomendation-service).
// RECOMMENDATION_SERVICE_TOKEN is server-only: the browser goes through
// /api/recommendations and never sees it.

const TIMEOUT_MS = 4000;

/**
 * Listing rows ready for mapListingToProperty, best match first, or null when
 * the service isn't configured or can't answer. Recommendations are an extra,
 * so callers show what they showed before instead of an error.
 */
export async function fetchRecommendations(
  path: "/recommendations" | `/similar/${number}`,
  params: { userId?: string | null; limit: number },
): Promise<{ data: any[]; personalized?: boolean } | null> {
  const base = process.env.RECOMMENDATION_SERVICE_URL;
  const token = process.env.RECOMMENDATION_SERVICE_TOKEN;
  if (!base || !token) return null;

  try {
    const url = new URL(path, base);
    url.searchParams.set("limit", String(params.limit));
    if (params.userId) url.searchParams.set("user_id", params.userId);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    if (!Array.isArray(body?.data)) throw new Error("unexpected response");
    return body;
  } catch (err) {
    console.error(`[recommendations] ${path} failed:`, err);
    return null;
  }
}
