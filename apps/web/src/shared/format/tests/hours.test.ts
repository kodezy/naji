import { describe, expect, it } from "vitest";

import { formatHours, parseHours } from "@/shared/format/hours";

describe("parseHours", () => {
  it.each([
    ["2", 120],
    ["1,5", 90],
    ["1.5", 90],
    ["0,25", 15],
    ["0,01", 1],
    ["1,33", 80],
    [" 3 ", 180],
    ["0", 0],
  ])("reads %s hours as %d minutes", (text, minutes) => {
    expect(parseHours(text)).toBe(minutes);
  });

  it("treats blank text as no duration", () => {
    expect(parseHours("")).toBeUndefined();
    expect(parseHours("   ")).toBeUndefined();
  });

  it.each(["1h", "1,234", "-1", "1,", ",5", "1.000,5", "abc"])("rejects %s", (text) => {
    expect(parseHours(text)).toBeNaN();
  });
});

describe("formatHours", () => {
  it.each([
    [90, "pt-BR", "1,5"],
    [90, "en-US", "1.5"],
    [120, "pt-BR", "2"],
    [80, "en-US", "1.33"],
    [1, "en-US", "0.02"],
    [60000, "pt-BR", "1000"],
  ] as const)("shows %d minutes as %s hours in %s", (minutes, locale, expected) => {
    expect(formatHours(minutes, locale)).toBe(expected);
  });

  it("reads back what it shows, to the same minute", () => {
    for (const minutes of [1, 7, 20, 45, 80, 100, 119, 1439]) {
      expect(parseHours(formatHours(minutes, "pt-BR"))).toBe(minutes);
    }
  });
});
