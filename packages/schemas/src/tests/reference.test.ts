import { describe, expect, it } from "vitest";

import { foldSearchText, matchRank } from "../reference.js";

describe("foldSearchText", () => {
  it("drops accents and punctuation and keeps single spaces", () => {
    expect(foldSearchText("  AK-47 | Redline (Field-Tested) ")).toBe("ak47 redline fieldtested");
    expect(foldSearchText("Poção   de Vida")).toBe("pocao de vida");
  });
});

describe("matchRank", () => {
  it.each([
    ["Magic Sword", "magic sword", 0],
    ["Magic Sword", "mag", 1],
    ["Magic Sword", "swo", 2],
    ["Magic Sword", "sword magic", 3],
    ["Magic Sword", "agic", 3],
    ["Magic Sword", "axe", null],
    ["Magic Sword", "!!", null],
  ])("ranks %s for %s as %s", (name, typed, expected) => {
    expect(matchRank(name, typed)).toBe(expected);
  });
});
