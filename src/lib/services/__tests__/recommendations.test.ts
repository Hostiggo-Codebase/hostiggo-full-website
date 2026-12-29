import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { fetchRecommendations } from "../recommendations";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RECOMMENDATION_SERVICE_URL", "https://rec.example");
  vi.stubEnv("RECOMMENDATION_SERVICE_TOKEN", "secret");
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("fetchRecommendations", () => {
  it("sends the service token in the header and the user in the query", async () => {
    fetchMock.mockResolvedValue(Response.json({ data: [{ listing_id: 1 }], personalized: true }));
    const result = await fetchRecommendations("/recommendations", { userId: "u1", limit: 8 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://rec.example/recommendations?limit=8&user_id=u1");
    expect(init.headers.Authorization).toBe("Bearer secret");
    expect(result?.data).toHaveLength(1);
  });

  it("returns null without calling out when it isn't configured", async () => {
    vi.stubEnv("RECOMMENDATION_SERVICE_TOKEN", "");
    expect(await fetchRecommendations("/similar/1", { limit: 8 })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["an error status", () => Promise.resolve(new Response("no", { status: 503 }))],
    ["a network failure", () => Promise.reject(new Error("timeout"))],
    ["an unexpected body", () => Promise.resolve(Response.json({ detail: "x" }))],
  ])("returns null on %s", async (_name, reply) => {
    fetchMock.mockImplementation(reply);
    expect(await fetchRecommendations("/recommendations", { limit: 8 })).toBeNull();
  });
});
