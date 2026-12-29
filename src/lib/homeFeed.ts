import { api, type HomeFeedRow } from "@/lib/api";

// Every visit prepares the next one: the mix on screen comes from this browser
// (no waiting), while a new mix is fetched for the next refresh. If that fetch
// fails, the stored mix stays, so the visitor still sees recommendations.

const KEY = "hostiggo:home-feed";
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // prices and listings change

type FindNear = () => Promise<{ lat: number; lng: number } | null>;

function readStored(viewer: string): HomeFeedRow[] | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const usable =
      stored?.viewer === viewer && Date.now() - stored.at < MAX_AGE_MS && Array.isArray(stored.rows) && stored.rows.length > 0;
    return usable ? stored.rows : null;
  } catch {
    return null;
  }
}

async function prepareNext(viewer: string, findNear: FindNear) {
  const rows = await api.homeFeed(await findNear());
  try {
    localStorage.setItem(KEY, JSON.stringify({ viewer, at: Date.now(), rows }));
  } catch {
    // Storage full or blocked: the next visit fetches instead.
  }
}

/** This visit's rows. Rejects only when there is nothing stored and the service can't answer. */
export async function loadHomeFeed(userId: string | null, findNear: FindNear): Promise<HomeFeedRow[]> {
  const viewer = userId ?? "guest";
  const ready = readStored(viewer);
  if (ready) {
    prepareNext(viewer, findNear).catch(() => {});
    return ready;
  }
  const rows = await api.homeFeed(await findNear());
  prepareNext(viewer, findNear).catch(() => {});
  return rows;
}
