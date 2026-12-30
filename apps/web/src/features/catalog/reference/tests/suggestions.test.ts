import { describe, expect, it } from "vitest";

import { type OwnedRecord, offeredNames, type Suggestion } from "@/features/catalog/reference/utils/suggestions";

const record = (name: string, referenceId: string | null = null): OwnedRecord => ({ name, referenceId });

const suggestion = (id: string, name: string): Suggestion => ({ id, name });

const names = (...args: Parameters<typeof offeredNames>) => offeredNames(...args).map(({ name }) => name);

describe("offeredNames", () => {
  it("keeps the order received before typing", () => {
    expect(names([], [suggestion("a", "World 301"), suggestion("b", "World 330")], "")).toEqual([
      "World 301",
      "World 330",
    ]);
  });

  it.each([
    ["its link", record("My sword", "a")],
    ["its name in another case", record(" mithril sword ")],
  ])("leaves out a registered name, found by %s", (_, owned) => {
    expect(names([owned], [suggestion("a", "Mithril Sword"), suggestion("b", "Mithril Warhammer")], "")).toEqual([
      "Mithril Warhammer",
    ]);
  });

  it("ranks typed text: exact, start, start of a word, any word", () => {
    const known = [
      suggestion("a", "Swordless Mithril"),
      suggestion("b", "Old Mithril Sword"),
      suggestion("c", "Mithril Sword of Fire"),
      suggestion("d", "Mithril Sword"),
    ];

    expect(names([], known, "mithril sword")).toEqual([
      "Mithril Sword",
      "Mithril Sword of Fire",
      "Old Mithril Sword",
      "Swordless Mithril",
    ]);
  });

  it("drops earlier results that no longer match", () => {
    expect(names([], [suggestion("a", "Mithril Sword"), suggestion("b", "Mithril Warhammer")], "mithril s")).toEqual([
      "Mithril Sword",
    ]);
  });
});
