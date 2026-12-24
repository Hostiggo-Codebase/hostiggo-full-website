import { describe, expect, it } from "vitest";
import { namesMatch, samePerson } from "../nameMatch";

describe("samePerson", () => {
  it("ignores case, order, honorifics and a dropped middle name", () => {
    expect(samePerson("daksh bhasin", "DAKSH KUMAR BHASIN")).toBe(true);
    expect(samePerson("Bhasin Daksh", "MR DAKSH BHASIN")).toBe(true);
  });
  it("accepts an initial next to a whole word", () => {
    expect(samePerson("D Bhasin", "DAKSH BHASIN")).toBe(true);
  });
  it("rejects initials only, in either direction", () => {
    expect(samePerson("A B", "ARUN BASU")).toBe(false);
    expect(namesMatch("ARUN BASU", "A B")).toBe(false);
  });
  it("rejects a bare first name and a different person", () => {
    expect(samePerson("Daksh", "DAKSH KUMAR BHASIN")).toBe(false);
    expect(samePerson("Rahul Sharma", "DAKSH BHASIN")).toBe(false);
  });
});
