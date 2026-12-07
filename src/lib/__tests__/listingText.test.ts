import { describe, expect, it } from "vitest";
import { MIN_DESCRIPTION_LENGTH, descriptionShortfall } from "../listingText";

describe("description minimum", () => {
  it("counts what is still missing, ignoring padding spaces", () => {
    expect(descriptionShortfall("")).toBe(MIN_DESCRIPTION_LENGTH);
    expect(descriptionShortfall(null)).toBe(MIN_DESCRIPTION_LENGTH);
    expect(descriptionShortfall("  short  ")).toBe(MIN_DESCRIPTION_LENGTH - 5);
    expect(descriptionShortfall(" ".repeat(400))).toBe(MIN_DESCRIPTION_LENGTH);
    expect(descriptionShortfall("a".repeat(MIN_DESCRIPTION_LENGTH))).toBe(0);
  });
});
