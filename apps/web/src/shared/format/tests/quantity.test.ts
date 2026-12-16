import { describe, expect, it } from "vitest";

import { formatQuantity } from "../quantity";

describe("formatQuantity", () => {
  it.each([
    ["pt-BR", 1234, "1.234"],
    ["en-US", 1234, "1,234"],
    ["pt-BR", 3, "3"],
    ["en-US", 3, "3"],
  ] as const)("%s formats %s", (locale, value, expected) => {
    expect(formatQuantity(value, locale)).toBe(expected);
  });
});
