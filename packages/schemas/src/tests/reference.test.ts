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
    ["Mithril Sword", "mithril sword", 0],
    ["Mithril Sword", "mit", 1],
    ["Mithril Sword", "swo", 2],
    ["Mithril Sword", "sword mithril", 3],
    ["Mithril Sword", "ithril", 3],
    ["Mithril Sword", "axe", null],
    ["Mithril Sword", "!!", null],
  ])("ranks %s for %s as %s", (name, typed, expected) => {
    expect(matchRank(name, typed)).toBe(expected);
  });
});
