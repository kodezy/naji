import { describe, expect, it } from "vitest";

import { mergeSuggestions, type OwnedRecord, type Suggestion } from "@/shared/reference/suggestions";

const record = (id: string, name: string, referenceId: string | null = null): OwnedRecord => ({
  id,
  name,
  referenceId,
});

const suggestion = (id: string, name: string, namePt: string | null = null): Suggestion => ({
  id,
  names: { "en-US": name, "pt-BR": namePt },
});

const names = (...args: Parameters<typeof mergeSuggestions>) => mergeSuggestions(...args).map(({ name }) => name);

describe("mergeSuggestions", () => {
  it("orders both lists together: exact, start, start of a word, any word", () => {
    const records = [record("1", "Old Magic Sword"), record("2", "The Swordmagic")];
    const suggestions = [suggestion("a", "Magic Sword of Fire"), suggestion("b", "Magic Sword")];

    expect(names([...records, record("3", "Swordless Magician")], suggestions, "magic sword", "en-US")).toEqual([
      "Magic Sword",
      "Magic Sword of Fire",
      "Old Magic Sword",
      "Swordless Magician",
      "The Swordmagic",
    ]);
  });

  it("puts the person's own records first on a tie, then sorts by name", () => {
    const records = [record("1", "Sword Z"), record("2", "Sword Y")];
    const suggestions = [suggestion("a", "Sword B"), suggestion("b", "Sword A")];

    expect(names(records, suggestions, "sword", "en-US")).toEqual(["Sword Y", "Sword Z", "Sword A", "Sword B"]);
  });

  it("lists every record and suggestion before typing", () => {
    expect(names([record("1", "Secura")], [suggestion("a", "Antica")], "", "en-US")).toEqual(["Secura", "Antica"]);
  });

  it.each([
    ["its link", record("1", "My sword", "a")],
    ["its name in another case", record("1", " magic sword ")],
    ["its name in the other language", record("1", "Espada Mágica")],
  ])("shows an owned entry once, found by %s", (_, owned) => {
    const options = mergeSuggestions([owned], [suggestion("a", "Magic Sword", "Espada Mágica")], "", "en-US");

    expect(options.map(({ id }) => id)).toEqual(["1"]);
  });

  it("finds a renamed record by the name of the entry it is linked to", () => {
    expect(names([record("1", "MS", "a")], [suggestion("a", "Magic Sword")], "magic", "en-US")).toEqual(["MS"]);
  });

  it("keeps names that differ only in punctuation apart", () => {
    expect(names([record("1", "AK47")], [suggestion("a", "AK-47")], "ak47", "en-US")).toEqual(["AK47", "AK-47"]);
  });

  it("shows the interface language, falls back to English, and matches both", () => {
    const suggestions = [suggestion("a", "Titanium Ore", "Minério de Titânio"), suggestion("b", "Titanium Bar")];

    expect(names([], suggestions, "titanium", "pt-BR")).toEqual(["Minério de Titânio", "Titanium Bar"]);
    expect(names([], suggestions, "minerio", "en-US")).toEqual(["Titanium Ore"]);
  });

  it("drops earlier results that no longer match", () => {
    expect(names([], [suggestion("a", "Magic Sword"), suggestion("b", "Magic Wand")], "magic s", "en-US")).toEqual([
      "Magic Sword",
    ]);
  });

  it("still finds a record whose name has no letters or digits", () => {
    expect(names([record("1", "★")], [], "★", "en-US")).toEqual(["★"]);
  });
});
