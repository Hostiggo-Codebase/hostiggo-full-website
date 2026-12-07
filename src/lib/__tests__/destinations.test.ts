import { describe, expect, it } from "vitest";
import { DESTINATIONS, DESTINATIONS_BY_SLUG, buildDestinations, stayBelongs } from "../destinations";

describe("destinations config", () => {
  it("has unique, url-safe slugs", () => {
    const slugs = DESTINATIONS.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
  });

  it("every destination names a district, state and summary", () => {
    for (const d of DESTINATIONS) {
      expect(d.districts.length).toBeGreaterThan(0);
      expect(d.state).toBeTruthy();
      expect(d.summary.length).toBeGreaterThan(40);
      expect(d.knownFor.length).toBeGreaterThan(0);
    }
  });

  it("never makes an unverifiable 'verified' claim in copy", () => {
    for (const d of DESTINATIONS) {
      expect(`${d.summary} ${d.knownFor.join(" ")} ${d.areaNote ?? ""}`).not.toMatch(/verified/i);
    }
  });

  it("looks up by slug", () => {
    expect(DESTINATIONS_BY_SLUG["shimla"]?.state).toBe("Himachal Pradesh");
  });
});

describe("destination pages built from live stays", () => {
  const stays = (district: string, state: string, n: number) => Array.from({ length: n }, () => ({ district, state }));
  const build = (rows: { district: string; state: string }[]) => new Map(buildDestinations(rows).map((d) => [d.slug, d]));

  it("gives a state with enough stays its own page (Goa)", () => {
    const m = build([...stays("Candolim", "Goa", 2), ...stays("Colva", "Goa", 1), ...stays("Mapusa", "Goa", 1)]);
    expect(m.get("goa")).toMatchObject({ kind: "state", count: 4, indexable: true, name: "Goa" });
    expect(m.get("candolim")).toBeUndefined(); // 2 stays is not enough
  });

  it("adds a city page once an unwritten district reaches the minimum", () => {
    const m = build(stays("indore", "Madhya Pradesh", 3));
    expect(m.get("indore")).toMatchObject({ name: "Indore", count: 3, indexable: true });
  });

  it("skips a state page that would only copy one city page", () => {
    const m = build(stays("Gurugram", "Haryana", 18));
    expect(m.get("gurugram")?.count).toBe(18);
    expect(m.get("haryana")).toBeUndefined();
  });

  it("keeps the state page when it adds enough beyond its biggest city", () => {
    const m = build([...stays("Bhopal", "Madhya Pradesh", 21), ...stays("Tala", "Madhya Pradesh", 9)]);
    expect(m.get("madhya-pradesh")?.count).toBe(30);
  });

  it("does not make pages for places below the minimum", () => {
    const m = build(stays("Puri", "Odisha", 1));
    expect(m.get("odisha")).toBeUndefined();
    expect(m.get("puri")).toBeUndefined();
  });

  it("keeps same-named districts in different states apart", () => {
    const shimla = DESTINATIONS_BY_SLUG["shimla"];
    expect(stayBelongs(shimla, { district: "Shimla", state: "Himachal Pradesh" })).toBe(true);
    expect(stayBelongs(shimla, { district: "Shimla", state: "Karnataka" })).toBe(false);
  });
});
