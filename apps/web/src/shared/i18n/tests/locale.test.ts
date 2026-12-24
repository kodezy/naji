import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCALE_STORAGE_KEY, readSavedLocale, resolveLocale, saveLocale } from "../locale";

describe("resolveLocale", () => {
  it.each([
    { languages: ["pt-BR"], saved: null, expected: "pt-BR" },
    { languages: ["pt"], saved: null, expected: "pt-BR" },
    { languages: ["en-GB"], saved: null, expected: "en-US" },
    { languages: ["fr"], saved: null, expected: "en-US" },
    { languages: ["fr"], saved: "pt-BR", expected: "pt-BR" },
    { languages: ["pt-BR"], saved: "not-a-locale", expected: "pt-BR" },
    { languages: ["en-US"], saved: "not-a-locale", expected: "en-US" },
  ] as const)("languages $languages saved $saved → $expected", ({ languages, saved, expected }) => {
    expect(resolveLocale(languages, saved)).toBe(expected);
  });
});

describe("locale storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("returns null when reading storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(readSavedLocale()).toBeNull();
  });

  it("does not throw when writing storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => saveLocale("pt-BR")).not.toThrow();
  });

  it("saves a locale under naji.locale", () => {
    saveLocale("pt-BR");

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("pt-BR");
  });
});
