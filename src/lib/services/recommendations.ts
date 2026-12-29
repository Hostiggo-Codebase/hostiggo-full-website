import "server-only";

// Client for the recommendation service (Hostiggo-Codebase/recomendation-service).
// RECOMMENDATION_SERVICE_TOKEN is server-only: the browser goes through
// /api/recommendations and /api/home-feed and never sees it.

const TIMEOUT_MS = 4000;

/**
 * The service's JSON answer, or null when it isn't configured or can't answer.
 * Recommendations are an extra, so callers fall back instead of showing an error.
 */
export async function fetchRecommendations<T>(
  path: "/home" | `/similar/${number}`,
  params: Record<string, string | number | null | undefined>,
  /** Names a signed-out visitor for the refresh limit. A hash, never the raw IP. */
  visitor?: string,
): Promise<T | null> {
  const base = process.env.RECOMMENDATION_SERVICE_URL;
  const token = process.env.RECOMMENDATION_SERVICE_TOKEN;
  if (!base || !token) return null;

  try {
    const url = new URL(path, base);
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined) url.searchParams.set(key, String(value));
    }
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, ...(visitor && { "X-Visitor": visitor }) },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    console.error(`[recommendations] ${path} failed:`, err);
    return null;
  }
}
