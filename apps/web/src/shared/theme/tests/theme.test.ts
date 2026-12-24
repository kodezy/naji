import { afterEach, describe, expect, it, vi } from "vitest";

import { readSavedTheme, resolveTheme, saveTheme, THEME_STORAGE_KEY } from "../theme";

describe("resolveTheme", () => {
  it.each([
    { theme: "system", systemDark: true, expected: "dark" },
    { theme: "system", systemDark: false, expected: "light" },
    { theme: "dark", systemDark: false, expected: "dark" },
    { theme: "light", systemDark: true, expected: "light" },
  ] as const)("$theme with system dark $systemDark → $expected", ({ theme, systemDark, expected }) => {
    expect(resolveTheme(theme, systemDark)).toBe(expected);
  });
});

describe("theme storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("follows the system when nothing valid is saved", () => {
    expect(readSavedTheme()).toBe("system");

    localStorage.setItem(THEME_STORAGE_KEY, "sepia");

    expect(readSavedTheme()).toBe("system");
  });

  it("reads back what was saved", () => {
    saveTheme("light");

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(readSavedTheme()).toBe("light");
  });

  it("falls back to the system when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(readSavedTheme()).toBe("system");
    expect(() => saveTheme("dark")).not.toThrow();
  });
});
