import { describe, expect, it } from "vitest";

import { type OwnedRecord, offeredNames, type Suggestion } from "@/features/catalog/reference/utils/suggestions";

const record = (name: string, referenceId: string | null = null): OwnedRecord => ({ name, referenceId });

const suggestion = (id: string, name: string): Suggestion => ({ id, name });

const names = (...args: Parameters<typeof offeredNames>) => offeredNames(...args).map(({ name }) => name);

describe("offeredNames", () => {
  it("keeps the order received before typing", () => {
    expect(names([], [suggestion("a", "Antica"), suggestion("b", "Secura")], "")).toEqual(["Antica", "Secura"]);
  });

  it.each([
    ["its link", record("My sword", "a")],
    ["its name in another case", record(" magic sword ")],
  ])("leaves out a registered name, found by %s", (_, owned) => {
    expect(names([owned], [suggestion("a", "Magic Sword"), suggestion("b", "Magic Wand")], "")).toEqual(["Magic Wand"]);
  });

  it("ranks typed text: exact, start, start of a word, any word", () => {
    const known = [
      suggestion("a", "Swordless Magic"),
      suggestion("b", "Old Magic Sword"),
      suggestion("c", "Magic Sword of Fire"),
      suggestion("d", "Magic Sword"),
    ];

    expect(names([], known, "magic sword")).toEqual([
      "Magic Sword",
      "Magic Sword of Fire",
      "Old Magic Sword",
      "Swordless Magic",
    ]);
  });

  it("drops earlier results that no longer match", () => {
    expect(names([], [suggestion("a", "Magic Sword"), suggestion("b", "Magic Wand")], "magic s")).toEqual([
      "Magic Sword",
    ]);
  });
});
