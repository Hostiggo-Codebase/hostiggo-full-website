import { beforeEach, expect, it, vi } from "vitest";

const homeFeed = vi.fn();
vi.mock("@/lib/api", () => ({ api: { homeFeed: (near: unknown) => homeFeed(near) } }));

import { loadHomeFeed } from "../homeFeed";

const mix = (title: string) => [{ kind: "popular", title, city: null, state: null, listings: [] }];
const settle = () => new Promise((r) => setTimeout(r, 0));
const nowhere = async () => null;
let calls = 0;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
  calls = 0;
  homeFeed.mockReset().mockImplementation(async () => mix(`mix ${++calls}`));
});

const visit = async (user: string | null = null) => {
  const [row] = await loadHomeFeed(user, nowhere);
  await settle();
  return row.title;
};

it("shows a different, already prepared mix on every refresh", async () => {
  expect([await visit(), await visit(), await visit()]).toEqual(["mix 1", "mix 2", "mix 3"]);
});

it("keeps showing the last mix while the service is down", async () => {
  await visit();
  homeFeed.mockRejectedValue(new Error("down"));
  expect([await visit(), await visit()]).toEqual(["mix 2", "mix 2"]);
});

it("never shows one person's mix to another", async () => {
  await visit("user-a");
  homeFeed.mockRejectedValue(new Error("down"));
  await expect(loadHomeFeed("user-b", nowhere)).rejects.toThrow("down");
  await expect(loadHomeFeed(null, nowhere)).rejects.toThrow("down");
});
