import { describe, expect, it } from "vitest";

import { formatCount } from "./count";

describe("formatCount", () => {
  it.each([
    [0, "0 worlds"],
    [1, "1 world"],
    [2, "2 worlds"],
  ])("formats %i", (count, expected) => {
    expect(formatCount(count, "world")).toBe(expected);
  });

  it("uses an irregular plural", () => {
    expect(formatCount(3, "category", "categories")).toBe("3 categories");
  });
});
